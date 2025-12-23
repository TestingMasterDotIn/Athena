import { useEffect, useCallback } from 'react';

interface ShortcutConfig {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  handler: () => void;
  description?: string;
}

export const useKeyboardShortcuts = (shortcuts: ShortcutConfig[]) => {
  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    shortcuts.forEach(shortcut => {
      const { key, ctrl = false, shift = false, alt = false, handler } = shortcut;
      
      const keyMatch = event.key.toLowerCase() === key.toLowerCase();
      const ctrlMatch = event.ctrlKey === ctrl || event.metaKey === ctrl;
      const shiftMatch = event.shiftKey === shift;
      const altMatch = event.altKey === alt;
      
      if (keyMatch && ctrlMatch && shiftMatch && altMatch) {
        event.preventDefault();
        handler();
      }
    });
  }, [shortcuts]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return shortcuts;
};

// Common shortcuts for Observability Hub
export const observabilityShortcuts = {
  refresh: { key: 'r', ctrl: true, description: 'Refresh data' },
  search: { key: '/', description: 'Focus search' },
  clearFilters: { key: 'c', ctrl: true, shift: true, description: 'Clear all filters' },
  nextTab: { key: 'Tab', ctrl: true, description: 'Next tab' },
  previousTab: { key: 'Tab', ctrl: true, shift: true, description: 'Previous tab' },
  help: { key: '?', description: 'Show keyboard shortcuts' },
  exportData: { key: 'e', ctrl: true, description: 'Export data' },
  toggleTheme: { key: 't', ctrl: true, shift: true, description: 'Toggle theme' }
};