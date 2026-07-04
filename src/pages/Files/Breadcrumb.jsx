import React from 'react';
import { Home } from 'lucide-react';

export default function Breadcrumb({ depthStack, navigateToBreadcrumb, navigate }) {
  return (
    <div className="flex items-center text-xs text-neutral-500 gap-1 overflow-x-auto whitespace-nowrap scrollbar-none py-1">
      <button onClick={() => navigate('/')} className="hover:text-white flex items-center gap-1 mr-1 text-neutral-400">
        <Home size={12} /> Dashboard
      </button>
      {depthStack.map((folder, idx) => (
        <span key={idx} className="flex items-center gap-1">
          <span className="text-neutral-700">/</span>
          <span
            className={`hover:text-white cursor-pointer transition max-w-[90px] truncate ${idx === 0 ? 'text-neutral-200 font-bold' : ''}`}
            onClick={() => navigateToBreadcrumb(idx)}
          >
            {folder.name}
          </span>
        </span>
      ))}
    </div>
  );
}
