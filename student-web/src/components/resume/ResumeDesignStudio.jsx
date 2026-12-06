import { useState, useMemo } from 'react';
import {
  Palette, Type, Layout, ShieldCheck, Star, Search, Check, Sparkles, AlertTriangle,
} from 'lucide-react';
import {
  AI_DESIGN_PROMPTS,
  COLOR_PALETTE_PRESETS,
  DESIGN_THEMES_LIBRARY,
  RESUME_TYPE_CATALOG,
  RESUME_TYPE_CATEGORIES,
  THEME_FILTER_CHIPS,
  TYPOGRAPHY_FONTS,
  getThemeById,
} from '../../data/resumeStudioCatalog';
import { evaluateAtsReadiness } from '../../data/resumeSchema';
import styles from '../../pages/ResumeBuilderPage.module.css';

export default function ResumeDesignStudio({
  templateId,
  resumeData,
  onSelectTheme,
  onConvertResumeType,
  onUpdateDesignConfig,
  onApplyAiDesignPrompt,
  onPreviewSwitch,
}) {
  const [studioTab, setStudioTab] = useState('themes'); // 'themes' | 'types' | 'customize' | 'ats'
  const [themeFilter, setThemeFilter] = useState('All');
  const [themeSearch, setThemeSearch] = useState('');
  const [typeCategory, setTypeCategory] = useState('All');
  const [typeSearch, setTypeSearch] = useState('');

  const cfg = resumeData.designConfig || {};
  const colors = cfg.colors || {};
  const typo = cfg.typography || {};
  const layout = cfg.layout || {};
  const page = cfg.page || {};
  const favorites = useMemo(
    () => (Array.isArray(cfg.favoriteThemes) ? cfg.favoriteThemes : []),
    [cfg.favoriteThemes]
  );

  const toggleFavoriteTheme = (id, e) => {
    e.stopPropagation();
    const nextFavs = favorites.includes(id)
      ? favorites.filter((x) => x !== id)
      : [...favorites, id];
    onUpdateDesignConfig({ favoriteThemes: nextFavs });
  };

  const filteredThemes = useMemo(() => {
    const q = themeSearch.trim().toLowerCase();
    return DESIGN_THEMES_LIBRARY.filter((t) => {
      if (themeFilter === 'Favorites' && !favorites.includes(t.id)) return false;
      if (themeFilter !== 'All' && themeFilter !== 'Favorites' && !t.tags.includes(themeFilter)) return false;
      if (q) {
        const blob = `${t.name} ${t.recommendedType} ${t.description} ${t.tags.join(' ')}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }, [themeFilter, themeSearch, favorites]);

  const filteredTypes = useMemo(() => {
    const q = typeSearch.trim().toLowerCase();
    return RESUME_TYPE_CATALOG.filter((rt) => {
      if (typeCategory !== 'All' && rt.category !== typeCategory) return false;
      if (q) {
        const blob = `${rt.label} ${rt.category} ${rt.description} ${rt.writingStyle}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }, [typeCategory, typeSearch]);

  const atsReport = useMemo(() => evaluateAtsReadiness(resumeData), [resumeData]);
  const activeTheme = getThemeById(templateId);

  return (
    <div className={styles.studioCard}>
      {/* Studio Sub-Navigation */}
      <div className={styles.studioTabBar}>
        <button type="button" onClick={() => setStudioTab('themes')} className={`${styles.studioTabBtn} ${studioTab === 'themes' ? styles.studioTabActive : ''}`}>
          <Palette size={14} /> Theme Gallery ({DESIGN_THEMES_LIBRARY.length})
        </button>
        <button type="button" onClick={() => setStudioTab('types')} className={`${styles.studioTabBtn} ${studioTab === 'types' ? styles.studioTabActive : ''}`}>
          <Layout size={14} /> Resume Types ({RESUME_TYPE_CATALOG.length})
        </button>
        <button type="button" onClick={() => setStudioTab('customize')} className={`${styles.studioTabBtn} ${studioTab === 'customize' ? styles.studioTabActive : ''}`}>
          <Type size={14} /> Customize Colors, Fonts &amp; Layout
        </button>
        <button type="button" onClick={() => setStudioTab('ats')} className={`${styles.studioTabBtn} ${studioTab === 'ats' ? styles.studioTabActive : ''}`}>
          <ShieldCheck size={14} /> ATS Mode &amp; Checks
        </button>
      </div>

      {/* Ready-Made AI Design Prompts */}
      <div className={styles.aiDesignPromptsStrip}>
        <span className={styles.aiDesignPromptsLabel}><Sparkles size={13} /> One-Click Design Presets:</span>
        <div className={styles.aiDesignPromptsRow}>
          {AI_DESIGN_PROMPTS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => onApplyAiDesignPrompt(p)}
              className={styles.aiDesignPromptBtn}
              title={p.prompt}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. THEME GALLERY */}
      {studioTab === 'themes' && (
        <div className={styles.studioSection}>
          <div className={styles.studioFilterRow}>
            <div className={styles.studioSearchWrap}>
              <Search size={14} />
              <input
                type="text"
                value={themeSearch}
                onChange={(e) => setThemeSearch(e.target.value)}
                placeholder="Search 22 visual themes (Teal, Academic, Sidebar, Minimal)..."
                className={styles.studioSearchInput}
              />
            </div>
          </div>

          <div className={styles.studioChipsRow}>
            {THEME_FILTER_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setThemeFilter(chip)}
                className={`${styles.studioChip} ${themeFilter === chip ? styles.studioChipActive : ''}`}
              >
                {chip === 'Favorites' ? `★ Favorites (${favorites.length})` : chip}
              </button>
            ))}
          </div>

          <div className={styles.themeGalleryGrid}>
            {filteredThemes.map((t) => {
              const isSelected = activeTheme.id === t.id;
              const isFav = favorites.includes(t.id);
              return (
                <div key={t.id} className={`${styles.themeThumbCard} ${isSelected ? styles.themeThumbSelected : ''}`}>
                  {/* Live Mini Document Thumbnail */}
                  <div className={styles.themeMiniPreview} style={{ background: t.colors.background }}>
                    {t.columnLayout === 'two-column' ? (
                      <div className={styles.miniTwoCol} style={{ flexDirection: t.sidebarPosition === 'right' ? 'row-reverse' : 'row' }}>
                        <div className={styles.miniSidebar} style={{ background: t.bgTreatment === 'sidebar-navy' ? t.colors.primary : '#F1F5F9' }} />
                        <div className={styles.miniMainCol}>
                          <div className={styles.miniBarTitle} style={{ background: t.colors.heading }} />
                          <div className={styles.miniBarLine} />
                          <div className={styles.miniBarAccent} style={{ background: t.colors.primary }} />
                          <div className={styles.miniBarLine} />
                        </div>
                      </div>
                    ) : (
                      <div className={styles.miniSingleCol}>
                        <div
                          className={styles.miniHeaderBlock}
                          style={{
                            background: t.bgTreatment === 'dark-header' ? t.colors.secondary : t.bgTreatment === 'gradient-header' ? `linear-gradient(90deg, ${t.colors.secondary}, ${t.colors.primary})` : 'transparent',
                            borderBottom: `2px solid ${t.colors.primary}`,
                          }}
                        />
                        <div className={styles.miniBarAccent} style={{ background: t.colors.primary }} />
                        <div className={styles.miniBarLine} />
                        <div className={styles.miniBarLineShort} />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => toggleFavoriteTheme(t.id, e)}
                      className={`${styles.themeFavBtn} ${isFav ? styles.themeFavBtnActive : ''}`}
                      title={isFav ? 'Remove from favorites' : 'Favorite theme'}
                    >
                      <Star size={13} fill={isFav ? '#F59E0B' : 'none'} />
                    </button>
                  </div>

                  <div className={styles.themeCardBody}>
                    <div className={styles.themeCardTop}>
                      <strong>{t.name}</strong>
                      <div className={styles.themeDots}>
                        <span style={{ background: t.colors.primary }} />
                        <span style={{ background: t.colors.secondary }} />
                        <span style={{ background: t.colors.accent }} />
                      </div>
                    </div>
                    <div className={styles.themeRecType}>{t.recommendedType}</div>
                    <p className={styles.themeDesc}>{t.description}</p>
                    <div className={styles.themeBadgesRow}>
                      <span className={styles.themeMetaBadge}>{t.columnLayout === 'two-column' ? '2-Column' : '1-Column'}</span>
                      {t.atsFriendly && <span className={styles.themeAtsBadge}>ATS-Safe</span>}
                    </div>
                    <div className={styles.themeCardActions}>
                      <button type="button" onClick={() => onSelectTheme(t.id)} className={isSelected ? styles.primaryToolBtn : styles.cardActionPrimary}>
                        {isSelected ? <><Check size={13} /> Selected</> : 'Select Theme'}
                      </button>
                      <button type="button" onClick={() => { onSelectTheme(t.id); onPreviewSwitch?.(); }} className={styles.cardActionBtn}>
                        Preview
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. RESUME TYPE GALLERY (37 Categories + Safe Smart Conversion) */}
      {studioTab === 'types' && (
        <div className={styles.studioSection}>
          <div className={styles.studioFilterRow}>
            <div className={styles.studioSearchWrap}>
              <Search size={14} />
              <input
                type="text"
                value={typeSearch}
                onChange={(e) => setTypeSearch(e.target.value)}
                placeholder="Search 37 resume types (USMLE, Doctor, Academic, Intern, Europass, Tech)..."
                className={styles.studioSearchInput}
              />
            </div>
          </div>

          <div className={styles.studioChipsRow}>
            {['All', ...RESUME_TYPE_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setTypeCategory(cat)}
                className={`${styles.studioChip} ${typeCategory === cat ? styles.studioChipActive : ''}`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className={styles.typeGalleryGrid}>
            {filteredTypes.map((rt) => {
              const isActive = cfg.resumeTypeId === rt.id;
              return (
                <div key={rt.id} className={`${styles.typeCard} ${isActive ? styles.typeCardActive : ''}`}>
                  <div className={styles.typeCardHead}>
                    <span className={styles.typeCategoryTag}>{rt.category}</span>
                    <span className={styles.typeLengthTag}>{rt.lengthGuidance}</span>
                  </div>
                  <h4 className={styles.typeTitle}>{rt.label}</h4>
                  <p className={styles.typeDesc}>{rt.description}</p>
                  <div className={styles.typeStyleHint}>Style: {rt.writingStyle}</div>
                  <button
                    type="button"
                    onClick={() => onConvertResumeType(rt.id)}
                    className={isActive ? styles.primaryToolBtn : styles.cardActionPrimary}
                  >
                    {isActive ? <><Check size={13} /> Active Type</> : 'Convert to This Type'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. CUSTOMIZATION STUDIO (Colors, Typography, Layout) */}
      {studioTab === 'customize' && (
        <div className={styles.customizeGrid}>
          {/* Color Palettes & Pickers */}
          <div className={styles.customizeBlock}>
            <h4 className={styles.customizeHeading}>Color Palettes &amp; Custom Colors</h4>
            <div className={styles.palettePresetRow}>
              {COLOR_PALETTE_PRESETS.map((pal) => (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => onUpdateDesignConfig({ colors: { ...pal.colors } })}
                  className={styles.palettePresetBtn}
                >
                  <span className={styles.paletteSwatch} style={{ background: `linear-gradient(135deg, ${pal.colors.secondary}, ${pal.colors.primary})` }} />
                  <span>{pal.name}</span>
                </button>
              ))}
            </div>

            <div className={styles.colorPickersGrid}>
              {[
                ['primary', 'Primary'],
                ['secondary', 'Secondary'],
                ['accent', 'Accent'],
                ['heading', 'Heading'],
                ['text', 'Body Text'],
                ['background', 'Paper Bg'],
                ['divider', 'Divider'],
              ].map(([key, label]) => (
                <label key={key} className={styles.colorPickerItem}>
                  <span>{label}</span>
                  <input
                    type="color"
                    value={colors[key] || '#0D9488'}
                    onChange={(e) => onUpdateDesignConfig({ colors: { ...colors, [key]: e.target.value } })}
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Typography */}
          <div className={styles.customizeBlock}>
            <h4 className={styles.customizeHeading}>Typography</h4>
            <div className={styles.formGrid2}>
              <label className={styles.formField}>
                <span className={styles.fieldLabel}>Heading Font</span>
                <select
                  value={typo.headingFont || 'Plus Jakarta Sans'}
                  onChange={(e) => onUpdateDesignConfig({ typography: { ...typo, headingFont: e.target.value } })}
                >
                  {TYPOGRAPHY_FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>
              </label>

              <label className={styles.formField}>
                <span className={styles.fieldLabel}>Body Font</span>
                <select
                  value={typo.bodyFont || 'Plus Jakarta Sans'}
                  onChange={(e) => onUpdateDesignConfig({ typography: { ...typo, bodyFont: e.target.value } })}
                >
                  {TYPOGRAPHY_FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>
              </label>

              <label className={styles.formField}>
                <span className={styles.fieldLabel}>Base Font Size ({typo.fontSize || 10.5} pt)</span>
                <input
                  type="range"
                  min="9"
                  max="12"
                  step="0.5"
                  value={typo.fontSize || 10.5}
                  onChange={(e) => onUpdateDesignConfig({ typography: { ...typo, fontSize: Number(e.target.value) } })}
                />
              </label>

              <label className={styles.formField}>
                <span className={styles.fieldLabel}>Line Spacing ({typo.lineHeight || 1.45})</span>
                <input
                  type="range"
                  min="1.2"
                  max="1.7"
                  step="0.05"
                  value={typo.lineHeight || 1.45}
                  onChange={(e) => onUpdateDesignConfig({ typography: { ...typo, lineHeight: Number(e.target.value) } })}
                />
              </label>

              <label className={styles.formField}>
                <span className={styles.fieldLabel}>Text Alignment</span>
                <select
                  value={typo.textAlign || 'left'}
                  onChange={(e) => onUpdateDesignConfig({ typography: { ...typo, textAlign: e.target.value } })}
                >
                  <option value="left">Left Aligned (ATS Recommended)</option>
                  <option value="justify">Justified</option>
                </select>
              </label>
            </div>
          </div>

          {/* Layout & Paper Settings */}
          <div className={styles.customizeBlock}>
            <h4 className={styles.customizeHeading}>Layout &amp; Page Controls</h4>
            <div className={styles.formGrid2}>
              <label className={styles.formField}>
                <span className={styles.fieldLabel}>Column Layout</span>
                <select
                  value={layout.columnLayout || 'single'}
                  onChange={(e) => onUpdateDesignConfig({ layout: { ...layout, columnLayout: e.target.value } })}
                >
                  <option value="single">Single Column (ATS Optimal)</option>
                  <option value="two-column">Two-Column Sidebar</option>
                </select>
              </label>

              {layout.columnLayout === 'two-column' && (
                <label className={styles.formField}>
                  <span className={styles.fieldLabel}>Sidebar Position</span>
                  <select
                    value={layout.sidebarPosition || 'left'}
                    onChange={(e) => onUpdateDesignConfig({ layout: { ...layout, sidebarPosition: e.target.value } })}
                  >
                    <option value="left">Left Sidebar</option>
                    <option value="right">Right Sidebar</option>
                  </select>
                </label>
              )}

              <label className={styles.formField}>
                <span className={styles.fieldLabel}>Paper Size</span>
                <select
                  value={page.paperSize || 'A4'}
                  onChange={(e) => onUpdateDesignConfig({ page: { ...page, paperSize: e.target.value } })}
                >
                  <option value="A4">A4 (210 × 297 mm)</option>
                  <option value="LETTER">US Letter (8.5 × 11 in)</option>
                </select>
              </label>

              <label className={styles.formField}>
                <span className={styles.fieldLabel}>Page Margins</span>
                <select
                  value={layout.margins || 'standard'}
                  onChange={(e) => onUpdateDesignConfig({ layout: { ...layout, margins: e.target.value } })}
                >
                  <option value="compact">Compact</option>
                  <option value="standard">Standard</option>
                  <option value="wide">Wide</option>
                </select>
              </label>

              <label className={styles.formField}>
                <span className={styles.fieldLabel}>Section Spacing</span>
                <select
                  value={layout.sectionSpacing || 'standard'}
                  onChange={(e) => onUpdateDesignConfig({ layout: { ...layout, sectionSpacing: e.target.value } })}
                >
                  <option value="compact">Compact</option>
                  <option value="standard">Standard</option>
                  <option value="relaxed">Relaxed</option>
                </select>
              </label>

              <label className={styles.formField}>
                <span className={styles.fieldLabel}>Header Alignment</span>
                <select
                  value={layout.headerAlign || 'left'}
                  onChange={(e) => onUpdateDesignConfig({ layout: { ...layout, headerAlign: e.target.value } })}
                >
                  <option value="left">Left Aligned</option>
                  <option value="center">Centered</option>
                </select>
              </label>

              <label className={styles.formField}>
                <span className={styles.fieldLabel}>Bullet Style</span>
                <select
                  value={layout.bulletStyle || 'disc'}
                  onChange={(e) => onUpdateDesignConfig({ layout: { ...layout, bulletStyle: e.target.value } })}
                >
                  <option value="disc">• Classic Disc</option>
                  <option value="dash">– Clean Dash</option>
                  <option value="square">▪ Compact Square</option>
                </select>
              </label>

              <label className={styles.checkboxInline}>
                <input
                  type="checkbox"
                  checked={Boolean(layout.showIcons)}
                  onChange={(e) => onUpdateDesignConfig({ layout: { ...layout, showIcons: e.target.checked } })}
                />
                <span>Show Section Icons in Visual Preview</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* 4. ATS OPTIMIZATION & TRANSPARENT CHECKS */}
      {studioTab === 'ats' && (
        <div className={styles.studioSection}>
          <div className={styles.atsModeBanner}>
            <div>
              <strong>ATS-Friendly Mode ({cfg.atsMode ? 'Active' : 'Visual Mode'})</strong>
              <p>Forces linear single-column reading order, standard text headings, zero sidebar/photo graphics, and selectable text across Preview, PDF, and DOCX.</p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateDesignConfig({ atsMode: !cfg.atsMode })}
              className={cfg.atsMode ? styles.primaryToolBtn : styles.secondaryToolBtn}
            >
              <ShieldCheck size={15} /> {cfg.atsMode ? 'ATS Mode ON (Switch to Visual)' : 'Enable ATS Mode'}
            </button>
          </div>

          <div className={styles.atsChecksList}>
            {atsReport.checks.map((chk) => (
              <div key={chk.id} className={styles.atsCheckRow}>
                <span className={chk.passed ? styles.atsCheckPass : styles.atsCheckWarn}>
                  {chk.passed ? <Check size={14} /> : <AlertTriangle size={14} />}
                </span>
                <div>
                  <strong>{chk.label}</strong>
                  <p>{chk.detail}</p>
                </div>
              </div>
            ))}
          </div>

          <p className={styles.atsLimitationNote}>{atsReport.limitationNote}</p>
        </div>
      )}
    </div>
  );
}
