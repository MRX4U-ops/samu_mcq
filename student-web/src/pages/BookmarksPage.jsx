import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Star, Search, X, Folder, FolderPlus, Pencil, Trash2, CheckSquare,
  Square, ExternalLink, StickyNote, Sparkles, Compass, AlertCircle, RotateCw
} from 'lucide-react';
import Navbar from '../components/Navbar';
import BottomNav from '../components/BottomNav';
import { useBookmarks, CONTENT_TYPE_META } from '../context/BookmarkContext';
import styles from './BookmarksPage.module.css';

const CATEGORY_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'mcq', label: 'MCQs' },
  { key: 'situational_task', label: 'Situational Tasks' },
  { key: 'topic,master_topic', label: 'Topics' },
  { key: 'drug', label: 'Drugs' },
  { key: 'drug_classification', label: 'Classifications' },
  { key: 'clinical_case', label: 'Clinical Cases' },
  { key: 'video', label: 'Videos' },
  { key: 'study_note,pharmacology_note,explanation', label: 'Notes' },
  { key: 'ai_response', label: 'AI Responses' },
];

export default function BookmarksPage() {
  const navigate = useNavigate();
  const {
    bookmarks,
    folders,
    loading,
    syncError,
    totalCount,
    countsByFolder,
    updateBookmark,
    deleteBookmark,
    bulkAction,
    createFolder,
    renameFolder,
    deleteFolder,
    refreshVault,
  } = useBookmarks();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [folderId, setFolderId] = useState('all');
  const [priorityOnly, setPriorityOnly] = useState(false);
  const [sort, setSort] = useState('newest');

  // Folder UI state
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingFolderId, setRenamingFolderId] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  // Note editing state
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Bulk select state
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkMoveFolderId, setBulkMoveFolderId] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const categoryCounts = useMemo(() => {
    const map = { all: bookmarks.length };
    for (const cat of CATEGORY_FILTERS) {
      if (cat.key === 'all') continue;
      const types = cat.key.split(',');
      map[cat.key] = bookmarks.filter((b) => types.includes(b.content_type)).length;
    }
    return map;
  }, [bookmarks]);

  const filteredBookmarks = useMemo(() => {
    let list = [...bookmarks];
    if (category !== 'all') {
      const types = category.split(',');
      list = list.filter((b) => types.includes(b.content_type));
    }
    if (folderId !== 'all') {
      list = list.filter((b) => b.folder_id === folderId);
    }
    if (priorityOnly) {
      list = list.filter((b) => Boolean(b.is_priority));
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (b) =>
          (b.title && b.title.toLowerCase().includes(q)) ||
          (b.description && b.description.toLowerCase().includes(q)) ||
          (b.subject && b.subject.toLowerCase().includes(q)) ||
          (b.topic && b.topic.toLowerCase().includes(q)) ||
          (b.personal_note && b.personal_note.toLowerCase().includes(q)) ||
          (b.folder_name && b.folder_name.toLowerCase().includes(q))
      );
    }

    list.sort((a, b) => {
      if (sort === 'priority') {
        if (Boolean(b.is_priority) !== Boolean(a.is_priority)) return b.is_priority ? 1 : -1;
        return new Date(b.created_at) - new Date(a.created_at);
      }
      if (sort === 'oldest') return new Date(a.created_at) - new Date(b.created_at);
      if (sort === 'az') return (a.title || '').localeCompare(b.title || '');
      if (sort === 'subject') {
        const sCmp = (a.subject || 'zzz').localeCompare(b.subject || 'zzz');
        if (sCmp !== 0) return sCmp;
        return (a.title || '').localeCompare(b.title || '');
      }
      return new Date(b.created_at) - new Date(a.created_at);
    });
    return list;
  }, [bookmarks, category, folderId, priorityOnly, search, sort]);

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    try {
      await createFolder(newFolderName.trim());
      setNewFolderName('');
      setShowNewFolder(false);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRenameFolder = async (e, id) => {
    e.preventDefault();
    if (!renameValue.trim()) return;
    try {
      await renameFolder(id, renameValue.trim());
      setRenamingFolderId(null);
      setRenameValue('');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteFolder = async (folder) => {
    if (!window.confirm(`Delete folder "${folder.name}"? Saved items inside it will be moved safely to General.`)) {
      return;
    }
    try {
      await deleteFolder(folder.id);
      if (folderId === folder.id) setFolderId('all');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSaveNote = async (id) => {
    setSavingNote(true);
    try {
      await updateBookmark(id, { personal_note: noteDraft });
      setEditingNoteId(null);
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingNote(false);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    if (selectedIds.size === filteredBookmarks.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredBookmarks.map((b) => b.id)));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Remove ${selectedIds.size} selected bookmark(s) from your Saved Vault?`)) return;
    setBusyAction(true);
    try {
      await bulkAction({ action: 'delete', ids: Array.from(selectedIds) });
      setSelectedIds(new Set());
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyAction(false);
    }
  };

  const handleBulkMove = async (targetFolderId) => {
    if (!targetFolderId || selectedIds.size === 0) return;
    setBusyAction(true);
    try {
      await bulkAction({ action: 'move', ids: Array.from(selectedIds), folderId: targetFolderId });
      setSelectedIds(new Set());
      setBulkMoveFolderId('');
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyAction(false);
    }
  };

  const handleClearAll = async () => {
    if (totalCount === 0) return;
    if (!window.confirm(`Clear ALL ${totalCount} items from your Saved Vault? This cannot be undone.`)) return;
    setBusyAction(true);
    try {
      await bulkAction({ action: 'clear_all' });
      setSelectedIds(new Set());
      setBulkMode(false);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyAction(false);
    }
  };

  const handleOpenBookmark = (b) => {
    const route = b.target_route && b.target_route.startsWith('/') ? b.target_route : '/home';
    navigate(route, { state: { bookmark: b, ...b.metadata } });
  };

  return (
    <div className={styles.page}>
      <Navbar />
      <main className={styles.container}>
        {/* Header */}
        <section className={styles.headerCard}>
          <div className={styles.headerTop}>
            <div className={styles.brandRow}>
              <div className={styles.vaultIcon}>
                <Star size={26} color="#FFFFFF" strokeWidth={2.3} />
              </div>
              <div>
                <div className={styles.titleRow}>
                  <h1 className={styles.title}>Bookmarks</h1>
                  <span className={styles.savedBadge}>SAVED</span>
                </div>
                <p className={styles.subtitle}>Saved Vault — Synced across your devices</p>
              </div>
            </div>

            <div className={styles.headerActions}>
              <span className={styles.countPill}>
                <Star size={14} color="#D97706" fill="#FBBF24" />
                {totalCount} {totalCount === 1 ? 'Saved Item' : 'Saved Items'}
              </span>
              <button
                type="button"
                className={`${styles.actionBtn} ${priorityOnly ? styles.actionBtnActive : ''}`}
                onClick={() => setPriorityOnly((p) => !p)}
              >
                <Sparkles size={14} />
                Priority Only
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${bulkMode ? styles.actionBtnActive : ''}`}
                onClick={() => {
                  setBulkMode((m) => !m);
                  setSelectedIds(new Set());
                }}
              >
                <CheckSquare size={14} />
                {bulkMode ? 'Done' : 'Select'}
              </button>
            </div>
          </div>

          <div className={styles.searchRow}>
            <div className={styles.searchWrap}>
              <Search size={17} className={styles.searchIcon} />
              <input
                type="text"
                className={styles.searchInput}
                placeholder="Search saved MCQs, drugs, clinical cases, topics, or personal notes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className={styles.clearSearchBtn}
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <select
              className={styles.sortSelect}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort bookmarks"
            >
              <option value="newest">Newest Saved</option>
              <option value="oldest">Oldest Saved</option>
              <option value="priority">Priority First</option>
              <option value="az">Alphabetical (A–Z)</option>
              <option value="subject">By Subject</option>
            </select>
          </div>
        </section>

        {syncError && (
          <div className={styles.errorBanner}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={16} />
              {syncError}
            </span>
            <button type="button" className={styles.actionBtn} onClick={refreshVault}>
              <RotateCw size={13} /> Retry Sync
            </button>
          </div>
        )}

        {/* Category Filter Pills */}
        <div className={styles.categoryRow}>
          {CATEGORY_FILTERS.map((cat) => {
            const count = categoryCounts[cat.key] || 0;
            const active = category === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                className={`${styles.catPill} ${active ? styles.catPillActive : ''}`}
                onClick={() => setCategory(cat.key)}
              >
                <span>{cat.label}</span>
                <span className={styles.catCount}>{count}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.layout}>
          {/* Folders Sidebar */}
          <aside className={styles.foldersPanel}>
            <div className={styles.foldersHeader}>
              <h2 className={styles.foldersTitle}>
                <Folder size={16} color="#D97706" /> Folders
              </h2>
              <button
                type="button"
                className={styles.newFolderBtn}
                onClick={() => setShowNewFolder((v) => !v)}
              >
                <FolderPlus size={13} /> New
              </button>
            </div>

            {showNewFolder && (
              <form className={styles.folderForm} onSubmit={handleCreateFolder}>
                <input
                  type="text"
                  className={styles.folderInput}
                  placeholder="Folder name..."
                  maxLength={50}
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  autoFocus
                />
                <button type="submit" className={styles.folderSaveBtn}>Add</button>
              </form>
            )}

            <div className={styles.folderList}>
              <button
                type="button"
                className={`${styles.folderItem} ${folderId === 'all' ? styles.folderItemActive : ''}`}
                onClick={() => setFolderId('all')}
              >
                <span className={styles.folderNameWrap}>
                  <Folder size={15} />
                  <span className={styles.folderNameText}>All Folders</span>
                </span>
                <span className={styles.catCount}>{totalCount}</span>
              </button>

              {folders.map((f) => {
                const isDefaultGeneral = f.is_default || f.name.toLowerCase() === 'general';
                const isRenaming = renamingFolderId === f.id;
                return (
                  <div key={f.id}>
                    {isRenaming ? (
                      <form className={styles.folderForm} onSubmit={(e) => handleRenameFolder(e, f.id)}>
                        <input
                          type="text"
                          className={styles.folderInput}
                          value={renameValue}
                          maxLength={50}
                          onChange={(e) => setRenameValue(e.target.value)}
                          autoFocus
                        />
                        <button type="submit" className={styles.folderSaveBtn}>Save</button>
                      </form>
                    ) : (
                      <div
                        role="button"
                        tabIndex={0}
                        className={`${styles.folderItem} ${folderId === f.id ? styles.folderItemActive : ''}`}
                        onClick={() => setFolderId(f.id)}
                        onKeyDown={(e) => e.key === 'Enter' && setFolderId(f.id)}
                      >
                        <span className={styles.folderNameWrap}>
                          <Folder size={15} />
                          <span className={styles.folderNameText}>{f.name}</span>
                        </span>
                        <span className={styles.folderActions}>
                          <span className={styles.catCount}>{countsByFolder[f.id] || 0}</span>
                          {!isDefaultGeneral && (
                            <>
                              <button
                                type="button"
                                className={styles.folderMiniBtn}
                                title="Rename folder"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setRenamingFolderId(f.id);
                                  setRenameValue(f.name);
                                }}
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                type="button"
                                className={styles.folderMiniBtn}
                                title="Delete folder"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteFolder(f);
                                }}
                              >
                                <Trash2 size={12} />
                              </button>
                            </>
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Main Bookmarks Area */}
          <section>
            {bulkMode && (
              <div className={styles.bulkBar}>
                <div className={styles.bulkGroup}>
                  <button type="button" className={styles.bulkBtn} onClick={selectAllVisible}>
                    {selectedIds.size === filteredBookmarks.length && filteredBookmarks.length > 0
                      ? 'Deselect All'
                      : `Select All (${filteredBookmarks.length})`}
                  </button>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>
                    {selectedIds.size} selected
                  </span>
                </div>

                <div className={styles.bulkGroup}>
                  <select
                    className={styles.bulkSelect}
                    value={bulkMoveFolderId}
                    disabled={selectedIds.size === 0 || busyAction}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBulkMoveFolderId(val);
                      if (val) handleBulkMove(val);
                    }}
                  >
                    <option value="">Move to folder...</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>

                  <button
                    type="button"
                    className={`${styles.bulkBtn} ${styles.bulkBtnDanger}`}
                    disabled={selectedIds.size === 0 || busyAction}
                    onClick={handleBulkDelete}
                  >
                    <Trash2 size={13} /> Delete Selected
                  </button>

                  {totalCount > 0 && (
                    <button
                      type="button"
                      className={styles.bulkBtn}
                      disabled={busyAction}
                      onClick={handleClearAll}
                    >
                      Clear All
                    </button>
                  )}
                </div>
              </div>
            )}

            {loading && bookmarks.length === 0 ? (
              <div className={styles.emptyState}>
                <p className={styles.emptySub}>Loading your Saved Vault...</p>
              </div>
            ) : filteredBookmarks.length === 0 ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>
                  <Star size={30} color="#D97706" />
                </div>
                <h2 className={styles.emptyTitle}>
                  {totalCount === 0 ? 'Your Saved Vault is Empty' : 'No Matching Bookmarks'}
                </h2>
                <p className={styles.emptySub}>
                  {totalCount === 0
                    ? 'Tap the Star icon on any MCQ, Situational Task, Topic, Drug, Clinical Case, Video, or Note to save it here for rapid revision.'
                    : 'Try clearing your search or switching category/folder filters.'}
                </p>
                {totalCount === 0 ? (
                  <Link to="/home" className={styles.exploreBtn}>
                    <Compass size={16} /> Explore Study Materials
                  </Link>
                ) : (
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => {
                      setSearch('');
                      setCategory('all');
                      setFolderId('all');
                      setPriorityOnly(false);
                    }}
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <div className={styles.cardsGrid}>
                {filteredBookmarks.map((b) => {
                  const meta = CONTENT_TYPE_META[b.content_type] || CONTENT_TYPE_META.resource;
                  const isSelected = selectedIds.has(b.id);
                  const isEditingNote = editingNoteId === b.id;

                  return (
                    <article
                      key={b.id}
                      className={`${styles.card} ${b.is_priority ? styles.cardPriority : ''}`}
                    >
                      <div className={styles.cardTop}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className={styles.cardBadges}>
                            {bulkMode && (
                              <button
                                type="button"
                                onClick={() => toggleSelect(b.id)}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  padding: 0,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  color: isSelected ? '#D97706' : '#94A3B8',
                                }}
                                aria-label="Select bookmark"
                              >
                                {isSelected ? <CheckSquare size={18} /> : <Square size={18} />}
                              </button>
                            )}
                            <span
                              className={styles.typeBadge}
                              style={{ background: meta.bg, color: meta.color }}
                            >
                              {meta.label}
                            </span>
                            {b.subject && <span className={styles.metaBadge}>{b.subject}</span>}
                            {b.topic && <span className={styles.metaBadge}>{b.topic}</span>}
                            <span className={styles.metaBadge}>
                              <Folder size={10} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                              {b.folder_name || 'General'}
                            </span>
                          </div>

                          <h3 className={styles.cardTitle}>{b.title}</h3>
                          {b.description && <p className={styles.cardDesc}>{b.description}</p>}
                        </div>

                        <button
                          type="button"
                          onClick={() => updateBookmark(b.id, { is_priority: !b.is_priority })}
                          title={b.is_priority ? 'Remove priority star' : 'Mark as high-priority'}
                          style={{
                            background: b.is_priority ? '#FEF3C7' : '#F8FAFC',
                            border: b.is_priority ? '1px solid #FCD34D' : '1px solid #E2E8F0',
                            borderRadius: 10,
                            width: 34,
                            height: 34,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          <Star
                            size={16}
                            color={b.is_priority ? '#D97706' : '#94A3B8'}
                            fill={b.is_priority ? '#FBBF24' : 'none'}
                          />
                        </button>
                      </div>

                      {isEditingNote ? (
                        <div className={styles.noteEditor}>
                          <textarea
                            className={styles.noteTextarea}
                            placeholder="Write a personal high-yield note or mnemonic..."
                            maxLength={1500}
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                          />
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              type="button"
                              className={styles.folderSaveBtn}
                              disabled={savingNote}
                              onClick={() => handleSaveNote(b.id)}
                            >
                              {savingNote ? 'Saving...' : 'Save Note'}
                            </button>
                            <button
                              type="button"
                              className={styles.iconActionBtn}
                              onClick={() => setEditingNoteId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        b.personal_note && (
                          <div className={styles.noteBox}>
                            <strong>Note:</strong> {b.personal_note}
                          </div>
                        )
                      )}

                      <div className={styles.cardFooter}>
                        <div className={styles.cardMetaLeft}>
                          <span>Saved {new Date(b.created_at).toLocaleDateString()}</span>
                          <select
                            className={styles.smallSelect}
                            value={b.folder_id || ''}
                            aria-label="Change folder"
                            onChange={(e) => updateBookmark(b.id, { folder_id: e.target.value })}
                          >
                            {folders.map((f) => (
                              <option key={f.id} value={f.id}>{f.name}</option>
                            ))}
                          </select>
                        </div>

                        <div className={styles.cardActions}>
                          <button
                            type="button"
                            className={styles.iconActionBtn}
                            onClick={() => {
                              setEditingNoteId(b.id);
                              setNoteDraft(b.personal_note || '');
                            }}
                          >
                            <StickyNote size={13} />
                            {b.personal_note ? 'Edit Note' : 'Add Note'}
                          </button>

                          <button
                            type="button"
                            className={styles.iconActionBtn}
                            onClick={() => deleteBookmark(b.id)}
                            title="Remove from Saved Vault"
                          >
                            <Trash2 size={13} /> Remove
                          </button>

                          <button
                            type="button"
                            className={styles.openBtn}
                            onClick={() => handleOpenBookmark(b)}
                          >
                            Open <ExternalLink size={13} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
