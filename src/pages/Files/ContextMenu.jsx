import React, { useEffect, useRef } from 'react';
import { Pencil, Globe, Link, Trash2 } from 'lucide-react';

export default function ContextMenu({
  item,
  x,
  y,
  isOwned,
  onClose,
  onRename,
  onToggleVisibility,
  onDelete,
  onCopyShareLink,
}) {
  const menuRef = useRef(null);
  const isPublic = Boolean(item?.public);

  // Close on Escape, outside click, or scroll
  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape') onClose();
    }
    function handleClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) onClose();
    }
    function handleScroll() {
      onClose();
    }

    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('scroll', handleScroll, true);
    };
  }, [onClose]);

  // Nudge into viewport after mount
  useEffect(() => {
    if (!menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (rect.right > vw) menuRef.current.style.left = `${x - rect.width}px`;
    if (rect.bottom > vh) menuRef.current.style.top = `${y - rect.height}px`;
  }, [x, y]);

  if (!item) return null;

  const Option = ({ icon: Icon, label, onClick, danger, disabled }) => (
    <button
      disabled={disabled}
      onMouseDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!disabled) {
          onClick();
          onClose();
        }
      }}
      className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs text-left transition rounded
        ${disabled
          ? 'text-neutral-700 cursor-not-allowed'
          : danger
            ? 'text-neutral-400 hover:bg-red-950/40 hover:text-red-400'
            : 'text-neutral-400 hover:bg-neutral-900 hover:text-white'
        }`}
    >
      <Icon size={12} className="shrink-0" />
      {label}
    </button>
  );

  return (
    <div
      ref={menuRef}
      style={{ top: y, left: x }}
      className="fixed z-[9999] min-w-[170px] border border-neutral-800 bg-neutral-950 rounded shadow-2xl shadow-black/60 p-1 font-mono"
      onContextMenu={(e) => e.preventDefault()}
    >
      <Option
        icon={Pencil}
        label="Rename"
        disabled={!isOwned}
        onClick={() => onRename(item)}
      />

      {isOwned && (
        isPublic ? (
          <Option
            icon={Globe}
            label="Make Private"
            onClick={() => onToggleVisibility(item, false)}
          />
        ) : (
          <Option
            icon={Globe}
            label="Make Public"
            onClick={() => onToggleVisibility(item, true)}
          />
        )
      )}

      <Option
        icon={Link}
        label="Copy Share Link"
        disabled={item.type !== 'file'}
        onClick={() => onCopyShareLink(item)}
      />

      <div className="my-1 border-t border-neutral-800" />

      <Option
        icon={Trash2}
        label="Delete"
        disabled={!isOwned}
        danger
        onClick={() => onDelete(item)}
      />
    </div>
  );
}
