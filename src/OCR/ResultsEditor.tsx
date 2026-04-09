import React, { useState, useCallback } from 'react';
import axios, { CancelTokenSource } from 'axios';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  ChevronDown,
  ChevronRight,
  Loader2,
  X,
  Save,
  Plus,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface OcrResult {
  [key: string]: any;
}

interface ResultsEditorProps {
  ocrResult?: OcrResult;
  fileName?: string;
  imagePreview?: string;
  onSave?: (result: OcrResult) => void;
}

const ResultsEditor: React.FC<ResultsEditorProps> = ({
  ocrResult,
  fileName,
  imagePreview,
  onSave,
}) => {
  const { toast } = useToast();
  const [editedResult, setEditedResult] = useState<OcrResult>(ocrResult || {});
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const [newKey, setNewKey] = useState('');
  const [showAddKey, setShowAddKey] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);

  const BACKEND_URL = import.meta.env.VITE_BACKEND_URL;

  const handleFieldChange = useCallback((key: string, value: any) => {
    setEditedResult(prev => {
      const keys = key.split('.');
      const newResult = { ...prev };
      let current = newResult;
      for (let i = 0; i < keys.length - 1; i++) {
        current[keys[i]] = { ...current[keys[i]] };
        current = current[keys[i]];
      }
      current[keys[keys.length - 1]] = value;
      return newResult;
    });
    setHasChanges(true);
  }, []);

  const handleSave = useCallback(() => {
    onSave?.(editedResult);
    setHasChanges(false);
    toast({
      title: 'Saved',
      description: 'OCR results have been saved.',
    });
  }, [editedResult, onSave, toast]);

  const addNewField = useCallback((key: string, value: any) => {
    if (!key.trim()) return;
    setEditedResult(prev => ({ ...prev, [key]: value }));
    setNewKey('');
    setShowAddKey(false);
    setHasChanges(true);
  }, []);

  const deleteField = useCallback((key: string) => {
    setEditedResult(prev => {
      const newResult = { ...prev };
      const keys = key.split('.');
      let current = newResult;
      for (let i = 0; i < keys.length - 1; i++) {
        current = current[keys[i]];
      }
      delete current[keys[keys.length - 1]];
      return newResult;
    });
    setHasChanges(true);
  }, []);

  const toggleKey = useCallback((key: string) => {
    setExpandedKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const renderJsonTree = (data: OcrResult, parentKey = '', depth = 0): React.ReactNode => {
    if (!data || typeof data !== 'object') {
      return (
        <Input
          value={String(data ?? '')}
          onChange={(e) => handleFieldChange(parentKey, e.target.value)}
          className="h-7 text-sm flex-1"
        />
      );
    }

    return Object.entries(data).map(([key, value]) => {
      const fullKey = parentKey ? `${parentKey}.${key}` : key;
      const isExpanded = expandedKeys.has(fullKey);
      const isObject = typeof value === 'object' && value !== null && !Array.isArray(value);
      const isArray = Array.isArray(value);

      return (
        <div key={fullKey} className={cn('text-sm', depth > 0 && 'ml-4')}>
          <div className="flex items-center gap-1.5 py-1 px-1 rounded hover:bg-muted/50 group">
            {isObject || isArray ? (
              <button
                onClick={() => toggleKey(fullKey)}
                className="flex items-center gap-1 hover:bg-muted rounded p-0.5 shrink-0"
              >
                {isExpanded ? (
                  <ChevronDown className="w-3 h-3 text-muted-foreground" />
                ) : (
                  <ChevronRight className="w-3 h-3 text-muted-foreground" />
                )}
                <span className="font-medium text-primary text-xs">{key}</span>
              </button>
            ) : (
              <>
                <span className="font-medium text-primary text-xs w-44 shrink-0 truncate">{key}</span>
                <Input
                  value={String(value ?? '')}
                  onChange={(e) => handleFieldChange(fullKey, e.target.value)}
                  className="h-7 text-sm flex-1"
                />
              </>
            )}
            {(isObject || isArray) && (
              <span className="text-xs text-muted-foreground ml-1">
                {isArray ? `[${value.length}]` : `{${Object.keys(value).length}}`}
              </span>
            )}
            <button
              onClick={() => deleteField(fullKey)}
              className="ml-auto opacity-0 group-hover:opacity-100 p-0.5 hover:bg-red-500/20 rounded transition-opacity"
            >
              <Trash2 className="w-3 h-3 text-red-500" />
            </button>
          </div>
          {isObject && isExpanded && (
            <div className="border-l border-border ml-2 pl-2">
              {renderJsonTree(value, fullKey, depth + 1)}
            </div>
          )}
          {isArray && isExpanded && (
            <div className="border-l border-border ml-2 pl-2 space-y-1">
              {value.map((item, i) => (
                <div key={i} className="flex items-center gap-2 py-0.5">
                  <span className="text-xs text-muted-foreground w-6">#{i}</span>
                  {typeof item === 'object' ? (
                    <div className="border rounded p-1.5 w-full">
                      {renderJsonTree(item, `${fullKey}[${i}]`, depth + 1)}
                    </div>
                  ) : (
                    <Input
                      value={String(item)}
                      onChange={(e) => {
                        const newArr = [...value];
                        newArr[i] = e.target.value;
                        handleFieldChange(fullKey, newArr);
                      }}
                      className="h-7 text-sm flex-1"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <Card className="p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">{fileName}</span>
          <Badge variant="secondary">OCR Result</Badge>
        </div>
        <div className="flex items-center gap-2">
          {hasChanges && (
            <Badge variant="outline" className="text-yellow-500 border-yellow-500">
              Unsaved
            </Badge>
          )}
          <Button
            size="sm"
            variant="default"
            onClick={handleSave}
            disabled={!hasChanges}
          >
            <Save className="w-3.5 h-3.5 mr-1" />
            Save
          </Button>
        </div>
      </div>

      {/* Image + JSON Side by Side */}
      <div className="grid grid-cols-2 gap-6">
        {/* Image */}
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Document Image</Label>
          <div className="rounded-lg border overflow-hidden bg-muted/20">
            {imagePreview ? (
              <img
                src={imagePreview}
                alt={fileName}
                className="w-full h-auto max-h-80 object-contain cursor-pointer hover:opacity-90 transition-opacity"
                onClick={() => setIsViewOpen(true)}
              />
            ) : (
              <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
                No image
              </div>
            )}
          </div>
          {imagePreview && (
            <p className="text-xs text-muted-foreground text-center">
              Click image to enlarge
            </p>
          )}
        </div>

        {/* JSON Editor */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">
              Extracted Data ({Object.keys(editedResult).length} fields)
            </Label>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-xs"
              onClick={() => setShowAddKey(true)}
            >
              <Plus className="w-3 h-3 mr-1" />
              Add Field
            </Button>
          </div>

          <div className="rounded-lg border bg-card overflow-auto max-h-80">
            <div className="p-3 space-y-0.5">
              {Object.keys(editedResult).length > 0 ? (
                renderJsonTree(editedResult)
              ) : (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No OCR data yet. Results from /bill will appear here.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Add New Field */}
      {showAddKey && (
        <div className="flex items-center gap-2 p-3 border rounded-lg bg-muted/30">
          <Input
            placeholder="Field name"
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
            className="h-8 text-sm"
            onKeyDown={(e) => {
              if (e.key === 'Enter') addNewField(newKey, '');
              if (e.key === 'Escape') setShowAddKey(false);
            }}
          />
          <Button size="sm" variant="default" onClick={() => addNewField(newKey, '')}>
            Add
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setShowAddKey(false)}>
            <X className="w-3 h-3" />
          </Button>
        </div>
      )}

      {/* Raw JSON (collapsible) */}
      {Object.keys(editedResult).length > 0 && (
        <details className="group">
          <summary className="text-xs text-muted-foreground cursor-pointer hover:text-primary">
            View raw JSON
          </summary>
          <Textarea
            value={JSON.stringify(editedResult, null, 2)}
            readOnly
            rows={8}
            className="font-mono text-xs mt-2"
          />
        </details>
      )}

      {/* Image Fullscreen Dialog */}
      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] p-0">
          <DialogHeader className="p-4 pb-0">
            <DialogTitle className="text-sm">{fileName}</DialogTitle>
          </DialogHeader>
          {imagePreview && (
            <img
              src={imagePreview}
              alt={fileName}
              className="w-full h-auto max-h-[80vh] object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default ResultsEditor;
