import React from 'react';

function renderInline(text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx} style={{ fontWeight: 700 }}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          style={{
            background: 'rgba(15, 23, 42, 0.08)',
            padding: '1px 5px',
            borderRadius: 4,
            fontSize: '0.92em',
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/**
 * Lightweight, safe markdown-style renderer for SAMU AI Tutor replies.
 * Formats headings, bold text, inline code, and bullet/numbered lists without extra dependencies.
 */
export function formatAIResponse(text) {
  if (!text) return null;
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let listItems = [];
  let listType = null;

  const flushList = () => {
    if (!listItems.length) return;
    const Tag = listType === 'ol' ? 'ol' : 'ul';
    blocks.push(
      <Tag
        key={`list-${blocks.length}`}
        style={{
          margin: '4px 0 6px',
          paddingLeft: 18,
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
        }}
      >
        {listItems.map((item, idx) => (
          <li key={idx} style={{ lineHeight: 1.5 }}>{renderInline(item)}</li>
        ))}
      </Tag>
    );
    listItems = [];
    listType = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      flushList();
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      if (listType && listType !== 'ul') flushList();
      listType = 'ul';
      listItems.push(bulletMatch[1]);
      continue;
    }

    const numMatch = trimmed.match(/^\d+[.)]\s+(.*)$/);
    if (numMatch) {
      if (listType && listType !== 'ol') flushList();
      listType = 'ol';
      listItems.push(numMatch[1]);
      continue;
    }

    flushList();

    const headingMatch = trimmed.match(/^#{1,4}\s+(.*)$/);
    if (headingMatch) {
      blocks.push(
        <div
          key={`h-${blocks.length}`}
          style={{ fontWeight: 800, fontSize: '1.02em', marginTop: blocks.length ? 6 : 0, marginBottom: 2 }}
        >
          {renderInline(headingMatch[1])}
        </div>
      );
      continue;
    }

    blocks.push(
      <p key={`p-${blocks.length}`} style={{ margin: '0 0 6px', lineHeight: 1.55 }}>
        {renderInline(trimmed)}
      </p>
    );
  }

  flushList();
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{blocks}</div>;
}
