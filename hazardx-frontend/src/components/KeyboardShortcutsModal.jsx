import React from 'react';
import { X, Keyboard, Command } from 'lucide-react';

const SHORTCUT_GROUPS = [
  {
    title: 'Navigation Shortcuts',
    items: [
      { key: '1', description: 'Jump to Operations Dashboard' },
      { key: '2', description: 'Jump to AI Detection Lab' },
      { key: '3', description: 'Jump to Road Network & Corridors' },
      { key: '4', description: 'Jump to Defect Reports & Registry' },
      { key: '5', description: 'Jump to Surface Analytics' },
      { key: '6', description: 'Jump to Contributor Network' }
    ]
  },
  {
    title: 'Operations & Navigation Tools',
    items: [
      { key: 'T', description: 'Toggle Dark / Light mode theme' },
      { key: 'R', description: 'Sync spatial telemetry from backend' },
      { key: '?', description: 'Toggle this keyboard shortcuts guide' },
      { key: 'Esc', description: 'Close any active modal, dialog, or drawer' }
    ]
  }
];

/**
 * Keyboard Shortcut Guide Modal (Checklist Item 19)
 * Opened with `?`. Accessible reference for power-user spatial navigation.
 */
export default function KeyboardShortcutsModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(3px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={onClose}
    >
      <div
        className="gov-card"
        style={{
          width: '100%',
          maxWidth: '480px',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '24px',
          background: 'var(--bg-surface)',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
          position: 'relative'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '6px',
              background: '#fef3c7',
              color: '#b45309',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Keyboard size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Keyboard Shortcuts Guide
              </h3>
              <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: 0 }}>
                Press <kbd style={{ padding: '1px 4px', background: 'var(--bg-subtle)', color: 'var(--text-primary)', border: '1px solid var(--border-medium)', borderRadius: '3px', fontFamily: 'monospace' }}>?</kbd> anytime to open this guide
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="btn btn-ghost"
            style={{ padding: '4px' }}
            title="Close (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {SHORTCUT_GROUPS.map((group, gIdx) => (
            <div key={gIdx}>
              <div style={{
                fontSize: '11px',
                fontWeight: 700,
                color: 'var(--text-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '8px'
              }}>
                {group.title}
              </div>

              <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                background: 'var(--bg-subtle)',
                padding: '8px 12px',
                borderRadius: '6px'
              }}>
                {group.items.map((item, iIdx) => (
                  <div key={iIdx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>{item.description}</span>
                    <kbd style={{
                      padding: '2px 7px',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-medium)',
                      borderRadius: '4px',
                      boxShadow: 'var(--shadow-xs)',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: 'var(--text-primary)'
                    }}>
                      {item.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: '18px', textAlign: 'center' }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%', padding: '8px' }}
            onClick={onClose}
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
