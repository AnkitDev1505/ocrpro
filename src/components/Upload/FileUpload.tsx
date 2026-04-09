import { useState, useCallback } from 'react';
import axios, { CancelTokenSource } from 'axios';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Upload, FileText, X, Eye, Loader2, RotateCcw, Zap, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

type ProcessingMode = 'slow' | 'fast';

interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  preview?: string;
  status: 'uploading' | 'processing' | 'completed' | 'error' | 'timeout';
  progress: number;
  countdown: number;
  ocrResult?: any;
  cancelToken?: CancelTokenSource;
  processingMode?: ProcessingMode;
}

interface FileUploadProps {
  onFileProcessed: (file: UploadedFile) => void;
}

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

export function FileUpload({ onFileProcessed }: FileUploadProps) {
  const { toast } = useToast();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [processingMode, setProcessingMode] = useState<ProcessingMode>('fast');

  const processFile = useCallback(async (file: UploadedFile) => {
    const source = axios.CancelToken.source();
    const mode = file.processingMode || processingMode;

    setFiles(prev => prev.map(f =>
      f.id === file.id ? { ...f, cancelToken: source, processingMode: mode } : f
    ));

    // Upload progress
    for (let progress = 0; progress <= 100; progress += 20) {
      await new Promise(r => setTimeout(r, 100));
      setFiles(prev => prev.map(f =>
        f.id === file.id ? { ...f, progress } : f
      ));
    }

    // Processing
    setFiles(prev => prev.map(f =>
      f.id === file.id ? { ...f, status: 'processing', progress: 0 } : f
    ));

    const formData = new FormData();
    formData.append('image', new File([await fetch(file.preview!).then(r => r.blob())], file.name, { type: file.type }));

    // Countdown timer starting from 200 for slow, 60 for fast
    const maxTime = mode === 'slow' ? 200 : 60;
    let countdown = maxTime;
    let timedOut = false;
    const countdownInterval = setInterval(() => {
      countdown -= 1;
      setFiles(prev => prev.map(f =>
        f.id === file.id ? { ...f, countdown } : f
      ));
      if (countdown <= 0 && !timedOut) {
        timedOut = true;
        source.cancel('Request timed out');
      }
    }, 1000);

    // Simulate initial processing progress
    const progressInterval = setInterval(() => {
      setFiles(prev => prev.map(f => {
        if (f.id === file.id && f.status === 'processing') {
          return { ...f, progress: Math.min(f.progress + 10, 90) };
        }
        return f;
      }));
    }, 500);

    try {
      const endpoint = mode === 'slow' ? '/api/process-slow' : '/api/process-fast';
      const result = await axios.post(`${SERVER_URL}${endpoint}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: mode === 'slow' ? 200000 : 60000,
        cancelToken: source.token,
      });

      clearInterval(progressInterval);
      clearInterval(countdownInterval);

      const processedFile: UploadedFile = {
        ...file,
        status: 'completed',
        progress: 100,
        ocrResult: result.data,
      };

      setFiles(prev => prev.map(f =>
        f.id === file.id ? processedFile : f
      ));

      onFileProcessed(processedFile);

      toast({
        title: "OCR Completed",
        description: `Successfully processed ${file.name} using ${mode === 'slow' ? 'Slow' : 'Fast'} mode`,
      });
    } catch (err) {
      clearInterval(progressInterval);
      clearInterval(countdownInterval);

      if (axios.isCancel(err)) {
        setFiles(prev => prev.filter(f => f.id !== file.id));
        return;
      }

      const isTimeout = countdown <= 0;

      setFiles(prev => prev.map(f =>
        f.id === file.id ? { ...f, status: isTimeout ? 'timeout' : 'error', progress: 0, countdown: maxTime } : f
      ));

      toast({
        title: isTimeout ? "Request Timed Out" : "OCR Failed",
        description: isTimeout ? `${maxTime}s limit reached. Click retry to try again.` : `Failed to process ${file.name}`,
        variant: "destructive",
      });
    }
  }, [onFileProcessed, toast, processingMode]);

  const handleFileSelect = useCallback((selectedFiles: FileList) => {
    const newFiles: UploadedFile[] = Array.from(selectedFiles).map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      name: file.name,
      size: file.size,
      type: file.type,
      status: 'uploading' as const,
      progress: 0,
      countdown: processingMode === 'slow' ? 200 : 60,
      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
      processingMode,
    }));

    setFiles(prev => [...prev, ...newFiles]);

    newFiles.forEach(processFile);
  }, [processFile, processingMode]);

  const cancelFile = (fileId: string) => {
    setFiles(prev => {
      const file = prev.find(f => f.id === fileId);
      if (file?.cancelToken) {
        file.cancelToken.cancel();
      }
      return prev.filter(f => f.id !== fileId);
    });
  };

  const retryFile = (fileId: string) => {
    setFiles(prev => {
      const file = prev.find(f => f.id === fileId);
      if (file) {
        const mode = file.processingMode || processingMode;
        const retryFile: UploadedFile = {
          ...file,
          status: 'uploading',
          progress: 0,
          countdown: mode === 'slow' ? 200 : 60,
          processingMode: mode,
        };
        processFile(retryFile);
        return prev.map(f => f.id === fileId ? retryFile : f);
      }
      return prev;
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="space-y-6">
      {/* Processing Mode Selection */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h3 className="font-semibold mb-1">Processing Mode</h3>
            <p className="text-sm text-muted-foreground">Choose how to process your bills</p>
          </div>
          <RadioGroup
            value={processingMode}
            onValueChange={(value: ProcessingMode) => setProcessingMode(value)}
            className="flex space-x-4"
          >
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="fast" id="fast" />
              <Label htmlFor="fast" className="flex items-center gap-2 cursor-pointer">
                <Zap className="w-4 h-4 text-yellow-500" />
                Fast
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="slow" id="slow" />
              <Label htmlFor="slow" className="flex items-center gap-2 cursor-pointer">
                <Clock className="w-4 h-4 text-blue-500" />
                Slow
              </Label>
            </div>
          </RadioGroup>
        </div>
        <div className="mt-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Zap className="w-3 h-3 text-yellow-500" /> Fast: Uses Gemini AI (quick, ~60s timeout)
          </span>
          <span className="mx-2">|</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3 text-blue-500" /> Slow: Uses traditional backend (~200s timeout)
          </span>
        </div>
      </Card>

      {/* Upload Area */}
      <Card className={cn(
        "border-2 border-dashed transition-all duration-200",
        isDragOver ? "border-primary bg-primary/5" : "border-border"
      )}>
        <div
          className="p-8 text-center"
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            if (e.dataTransfer.files) handleFileSelect(e.dataTransfer.files);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragOver(false);
          }}
        >
          <div className="mx-auto w-16 h-16 gradient-primary rounded-full flex items-center justify-center mb-4">
            <Upload className="w-8 h-8 text-white" />
          </div>
          <h3 className="text-lg font-semibold mb-2">Upload Bills & Invoices</h3>
          <p className="text-muted-foreground mb-4">
            Drag and drop your files here, or click to browse
          </p>
          <Button
            variant="outline"
            onClick={() => {
              const input = document.createElement('input');
              input.type = 'file';
              input.multiple = true;
              input.accept = 'image/*';
              input.onchange = (e) => {
                const target = e.target as HTMLInputElement;
                if (target.files) handleFileSelect(target.files);
              };
              input.click();
            }}
          >
            Choose Files
          </Button>
          <p className="text-xs text-muted-foreground mt-2">
            Supports: JPG, PNG (Max 10MB each)
          </p>
        </div>
      </Card>

      {/* File List */}
      {files.length > 0 && (
        <Card>
          <div className="p-6">
            <h3 className="text-lg font-semibold mb-4">Processing Files</h3>
            <div className="space-y-4">
              {files.map(file => (
                <div key={file.id} className="flex items-center space-x-4 p-3 glass rounded-lg">
                  <div className="flex-shrink-0">
                    {file.preview ? (
                      <img src={file.preview} alt={file.name} className="w-10 h-10 object-cover rounded" />
                    ) : (
                      <div className="w-10 h-10 bg-muted rounded flex items-center justify-center">
                        <FileText className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-sm font-medium truncate">{file.name}</p>
                      {file.status !== 'completed' && (
                        <Button variant="ghost" size="icon" onClick={() => cancelFile(file.id)} className="h-6 w-6">
                          <X className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs text-muted-foreground">
                        {formatFileSize(file.size)}
                      </span>
                      <span className="text-xs text-muted-foreground">•</span>
                      <span className={cn(
                        "text-xs font-medium",
                        file.processingMode === 'fast' ? "text-yellow-600" : "text-blue-600"
                      )}>
                        {file.processingMode === 'fast' ? (
                          <span className="flex items-center gap-1"><Zap className="w-3 h-3" /> Fast</span>
                        ) : (
                          <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Slow</span>
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mb-2">
                      {file.status === 'uploading' ? 'Uploading...' :
                       file.status === 'processing' ? `Processing with ${file.processingMode === 'fast' ? 'Gemini AI' : 'traditional backend'}...` :
                       file.status === 'timeout' ? `Timed out (${file.countdown}s)` :
                       file.status}
                    </p>
                    <Progress value={file.progress} className="h-1" />
                  </div>
                  {file.status === 'completed' && (
                    <Button variant="outline" size="sm">
                      <Eye className="w-3 h-3 mr-1" />
                      View
                    </Button>
                  )}
                  {file.status === 'processing' && (
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                      <span className="text-xs text-muted-foreground font-mono">{file.countdown}s</span>
                    </div>
                  )}
                  {(file.status === 'timeout' || file.status === 'error') && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs"
                      onClick={() => retryFile(file.id)}
                    >
                      <RotateCcw className="w-3 h-3 mr-1" />
                      Retry
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
