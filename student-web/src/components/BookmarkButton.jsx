import { useState } from 'react';
import { Star } from 'lucide-react';
import { useBookmarks } from '../context/BookmarkContext';

export default function BookmarkButton({
  item,
  size = 17,
  variant = 'icon', // 'icon' | 'pill'
  label,
  className = '',
  style = {},
}) {
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const [busy, setBusy] = useState(false);

  if (!item || !item.content_type || !item.content_id) return null;

  const saved = isBookmarked(item.content_type, item.content_id);

  const handleClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      await toggleBookmark(item);
    } finally {
      setBusy(false);
    }
  };

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        title={saved ? 'Remove from Saved Vault' : 'Save to Bookmarks'}
        aria-pressed={saved}
        className={className}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 12px',
          borderRadius: 999,
          border: saved ? '1.5px solid #F59E0B' : '1.5px solid #E2E8F0',
          background: saved ? '#FFFBEB' : '#FFFFFF',
          color: saved ? '#B45309' : '#475569',
          fontSize: 12.5,
          fontWeight: 600,
          cursor: busy ? 'wait' : 'pointer',
          transition: 'all 0.15s ease',
          ...style,
        }}
      >
        <Star
          size={size}
          color={saved ? '#D97706' : '#64748B'}
          fill={saved ? '#FBBF24' : 'none'}
        />
        <span>{label || (saved ? 'Saved' : 'Save')}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      title={saved ? 'Remove from Saved Vault' : 'Save to Bookmarks'}
      aria-pressed={saved}
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 34,
        height: 34,
        borderRadius: 10,
        border: saved ? '1.5px solid #FDE68A' : '1.5px solid #E2E8F0',
        background: saved ? '#FFFBEB' : '#FFFFFF',
        color: saved ? '#D97706' : '#64748B',
        cursor: busy ? 'wait' : 'pointer',
        transition: 'all 0.15s ease',
        flexShrink: 0,
        ...style,
      }}
    >
      <Star
        size={size}
        color={saved ? '#D97706' : '#64748B'}
        fill={saved ? '#FBBF24' : 'none'}
      />
    </button>
  );
}
