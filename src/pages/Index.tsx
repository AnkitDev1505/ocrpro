import { useState } from 'react';
import { Sidebar } from '@/components/Layout/Sidebar';
import { Dashboard } from '@/components/Dashboard/Dashboard';
import { FileUpload } from '@/components/Upload/FileUpload';
import { ResultsEditor } from '@/components/OCR/ResultsEditor';
import { CustomerManagement } from '@/components/Customers/CustomerManagement';
import { Card } from '@/components/ui/card';
import { Search, Settings, FileText } from 'lucide-react';

interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  preview?: string;
  status: 'uploading' | 'processing' | 'completed' | 'error' | 'timeout';
  progress: number;
  ocrResult?: any;
}

const Index = () => {
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [processedFiles, setProcessedFiles] = useState<UploadedFile[]>([]);

  const handleFileProcessed = (file: UploadedFile) => {
    setProcessedFiles(prev => [...prev, file]);
  };

  const handleOCRSave = (result: any) => {
    console.log('Saving OCR result:', result);
    // In a real app, this would save to database
  };

  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard />;
      
      case 'upload':
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-bold">Upload & OCR</h1>
              <p className="text-muted-foreground">
                Upload your bills and invoices for automated OCR processing.
              </p>
            </div>
            <FileUpload onFileProcessed={handleFileProcessed} />
            
            {/* Show OCR Results */}
            {processedFiles.length > 0 && (
              <div className="space-y-6">
                <h2 className="text-xl font-semibold">Processed Results</h2>
                {processedFiles.map(file => (
                  file.ocrResult && (
                    <ResultsEditor
                      key={file.id}
                      ocrResult={file.ocrResult}
                      fileName={file.name}
                      imagePreview={file.preview}
                      onSave={handleOCRSave}
                    />
                  )
                ))}
              </div>
            )}
          </div>
        );
      
      case 'customers':
        return <CustomerManagement />;
      
      case 'invoices':
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-bold">Invoice Management</h1>
              <p className="text-muted-foreground">
                View and manage all processed invoices.
              </p>
            </div>
            <Card className="p-12 text-center">
              <div className="w-16 h-16 gradient-primary rounded-full mx-auto mb-4 flex items-center justify-center">
                <FileText className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Invoice Management</h3>
              <p className="text-muted-foreground">
                This feature requires backend integration. Connect to Supabase to enable invoice storage and management.
              </p>
            </Card>
          </div>
        );
      
      case 'search':
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-bold">Search & Analytics</h1>
              <p className="text-muted-foreground">
                Search through invoices and view analytics.
              </p>
            </div>
            <Card className="p-12 text-center">
              <div className="w-16 h-16 gradient-primary rounded-full mx-auto mb-4 flex items-center justify-center">
                <Search className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Advanced Search</h3>
              <p className="text-muted-foreground">
                This feature requires backend integration. Connect to Supabase to enable search functionality.
              </p>
            </Card>
          </div>
        );
      
      case 'settings':
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-bold">Settings</h1>
              <p className="text-muted-foreground">
                Configure your OCR processing preferences.
              </p>
            </div>
            <Card className="p-12 text-center">
              <div className="w-16 h-16 gradient-primary rounded-full mx-auto mb-4 flex items-center justify-center">
                <Settings className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Application Settings</h3>
              <p className="text-muted-foreground">
                Configure OCR settings, user preferences, and system configuration.
              </p>
            </Card>
          </div>
        );
      
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="flex h-screen bg-background">
      <Sidebar currentPage={currentPage} onPageChange={setCurrentPage} />
      <main className="flex-1 overflow-auto">
        <div className="p-8">
          {renderCurrentPage()}
        </div>
      </main>
    </div>
  );
};

export default Index;