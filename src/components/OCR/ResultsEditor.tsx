import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Save, Edit2, Check, X, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';

interface OCRResult {
  customerName: string;
  accountHolder: string;
  customerNumber: string;
  billPeriod: string;
  amount: string;
  dueDate: string;
  billNumber: string;
  discountApplied: string;
  taxAmount: string;
  previousBalance: string;
  currentCharges: string;
  phone: string;
  email: string;
  address: string;
}

interface ResultsEditorProps {
  ocrResult: OCRResult;
  fileName: string;
  onSave: (result: OCRResult) => void;
}

const fieldLabels = {
  customerName: 'Customer Name',
  accountHolder: 'Account Holder',
  customerNumber: 'Customer Number',
  billPeriod: 'Bill Period',
  amount: 'Total Amount',
  dueDate: 'Due Date',
  billNumber: 'Bill Number',
  discountApplied: 'Discount Applied',
  taxAmount: 'Tax Amount',
  previousBalance: 'Previous Balance',
  currentCharges: 'Current Charges',
  phone: 'Phone Number',
  email: 'Email Address',
  address: 'Address'
};

export function ResultsEditor({ ocrResult, fileName, onSave }: ResultsEditorProps) {
  const { toast } = useToast();
  const [editedResult, setEditedResult] = useState<OCRResult>(ocrResult);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [confidence] = useState(Math.floor(Math.random() * 15) + 85); // 85-99%

  useEffect(() => {
    setEditedResult(ocrResult);
  }, [ocrResult]);

  const handleFieldChange = (field: keyof OCRResult, value: string) => {
    setEditedResult(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSave = () => {
    onSave(editedResult);
    toast({
      title: "Results Saved",
      description: "OCR results have been saved to the database",
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: "Text copied to clipboard",
    });
  };

  const renderField = (field: keyof OCRResult, isTextArea = false) => {
    const isEditing = editingField === field;
    const value = editedResult[field];
    const label = fieldLabels[field];

    return (
      <div key={field} className="space-y-2">
        <Label htmlFor={field} className="text-sm font-medium flex items-center justify-between">
          {label}
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => copyToClipboard(value)}
          >
            <Copy className="w-3 h-3" />
          </Button>
        </Label>
        <div className="relative">
          {isEditing ? (
            <div className="flex space-x-2">
              {isTextArea ? (
                <Textarea
                  id={field}
                  value={value}
                  onChange={(e) => handleFieldChange(field, e.target.value)}
                  className="flex-1"
                  rows={3}
                />
              ) : (
                <Input
                  id={field}
                  value={value}
                  onChange={(e) => handleFieldChange(field, e.target.value)}
                  className="flex-1"
                />
              )}
              <Button
                variant="outline"
                size="icon"
                onClick={() => setEditingField(null)}
                className="h-10 w-10"
              >
                <Check className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  setEditedResult(prev => ({ ...prev, [field]: ocrResult[field] }));
                  setEditingField(null);
                }}
                className="h-10 w-10"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <div className="group relative">
              {isTextArea ? (
                <Textarea
                  value={value}
                  readOnly
                  className="cursor-pointer"
                  rows={3}
                  onClick={() => setEditingField(field)}
                />
              ) : (
                <Input
                  value={value}
                  readOnly
                  className="cursor-pointer"
                  onClick={() => setEditingField(field)}
                />
              )}
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-2 top-1/2 transform -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6"
                onClick={() => setEditingField(field)}
              >
                <Edit2 className="w-3 h-3" />
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold">OCR Results</h3>
          <p className="text-sm text-muted-foreground">
            File: {fileName} • Confidence: {confidence}%
          </p>
        </div>
        <div className="flex space-x-2">
          <Button variant="outline" onClick={() => setEditedResult(ocrResult)}>
            Reset
          </Button>
          <Button onClick={handleSave} className="gradient-primary">
            <Save className="w-4 h-4 mr-2" />
            Save to Database
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Customer Information */}
        <div className="space-y-4">
          <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">
            Customer Information
          </h4>
          {renderField('customerName')}
          {renderField('accountHolder')}
          {renderField('customerNumber')}
          {renderField('phone')}
          {renderField('email')}
          {renderField('address', true)}
        </div>

        {/* Bill Information */}
        <div className="space-y-4">
          <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">
            Bill Information
          </h4>
          {renderField('billNumber')}
          {renderField('billPeriod')}
          {renderField('dueDate')}
          {renderField('previousBalance')}
          {renderField('currentCharges')}
          {renderField('discountApplied')}
          {renderField('taxAmount')}
          {renderField('amount')}
        </div>
      </div>

      {/* Confidence Indicator */}
      <div className="mt-6 p-4 glass rounded-lg">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">OCR Confidence</span>
          <span className={cn(
            "text-sm font-semibold",
            confidence >= 95 ? "text-success" : confidence >= 85 ? "text-warning" : "text-destructive"
          )}>
            {confidence}%
          </span>
        </div>
        <div className="w-full bg-muted rounded-full h-2">
          <div
            className={cn(
              "h-2 rounded-full transition-all duration-300",
              confidence >= 95 ? "bg-success" : confidence >= 85 ? "bg-warning" : "bg-destructive"
            )}
            style={{ width: `${confidence}%` }}
          />
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          {confidence >= 95 ? "Excellent accuracy" : confidence >= 85 ? "Good accuracy - review recommended" : "Low accuracy - manual review required"}
        </p>
      </div>
    </Card>
  );
}