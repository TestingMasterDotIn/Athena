import React from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Keyboard } from 'lucide-react';

interface ShortcutItem {
  keys: string[];
  description: string;
  category: 'Navigation' | 'Filters' | 'Actions' | 'General';
}

const shortcuts: ShortcutItem[] = [
  // Navigation
  { keys: ['Ctrl', 'Tab'], description: 'Next tab', category: 'Navigation' },
  { keys: ['Ctrl', 'Shift', 'Tab'], description: 'Previous tab', category: 'Navigation' },
  { keys: ['Alt', '1-9'], description: 'Go to specific tab', category: 'Navigation' },
  
  // Filters
  { keys: ['/'], description: 'Focus search input', category: 'Filters' },
  { keys: ['Ctrl', 'Shift', 'C'], description: 'Clear all filters', category: 'Filters' },
  { keys: ['Ctrl', 'P'], description: 'Open project filter', category: 'Filters' },
  { keys: ['Ctrl', 'D'], description: 'Open date filter', category: 'Filters' },
  
  // Actions
  { keys: ['Ctrl', 'R'], description: 'Refresh data', category: 'Actions' },
  { keys: ['Ctrl', 'E'], description: 'Export data', category: 'Actions' },
  { keys: ['Ctrl', 'S'], description: 'Save current view', category: 'Actions' },
  
  // General
  { keys: ['?'], description: 'Show keyboard shortcuts', category: 'General' },
  { keys: ['Ctrl', 'Shift', 'T'], description: 'Toggle theme', category: 'General' },
  { keys: ['Esc'], description: 'Close dialog/modal', category: 'General' },
];

interface KeyboardShortcutsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const KeyboardShortcutsDialog: React.FC<KeyboardShortcutsDialogProps> = ({ open, onOpenChange }) => {
  const categories = Array.from(new Set(shortcuts.map(s => s.category)));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Keyboard className="h-5 w-5" />
            Keyboard Shortcuts
          </DialogTitle>
          <DialogDescription>
            Quick keyboard shortcuts to navigate and control the Observability Hub
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6 mt-4">
          {categories.map(category => (
            <div key={category}>
              <h3 className="font-semibold text-sm text-muted-foreground mb-3">{category}</h3>
              <div className="space-y-2">
                {shortcuts
                  .filter(s => s.category === category)
                  .map((shortcut, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                    >
                      <span className="text-sm">{shortcut.description}</span>
                      <div className="flex gap-1">
                        {shortcut.keys.map((key, i) => (
                          <React.Fragment key={i}>
                            <Badge
                              variant="secondary"
                              className="font-mono text-xs px-2 py-0.5 bg-gray-200 dark:bg-gray-700"
                            >
                              {key}
                            </Badge>
                            {i < shortcut.keys.length - 1 && (
                              <span className="text-muted-foreground mx-1">+</span>
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
        
        <div className="mt-6 pt-4 border-t">
          <p className="text-xs text-muted-foreground text-center">
            Press <Badge variant="secondary" className="font-mono text-xs px-2 py-0.5 mx-1">?</Badge> at any time to show this help
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};