import React, { useState } from 'react';
import axios from 'axios';

const FileUpload: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [processingOption, setProcessingOption] = useState<'slow' | 'fast' | ''>('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      setSelectedFile(event.target.files[0]);
    }
  };

  const handleOptionChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setProcessingOption(event.target.value as 'slow' | 'fast');
  };

  const handleProcess = async () => {
    if (!selectedFile || !processingOption) {
      alert('Please select a file and processing option.');
      return;
    }

    setLoading(true);
    setResult(null);

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      if (processingOption === 'slow') {
        // Traditional backend processing
        const response = await axios.post('/api/process-slow', formData);
        setResult(response.data.result);
      } else if (processingOption === 'fast') {
        // Gemini AI processing
        const apiKey = process.env.REACT_APP_GEMINI_API_KEY;
        const response = await axios.post(
          'https://api.gemini-ai.com/process',
          formData,
          {
            headers: {
              Authorization: `Bearer ${apiKey}`,
            },
          }
        );
        setResult(response.data.result);
      }
    } catch (error) {
      console.error('Error processing file:', error);
      alert('An error occurred while processing the file.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="file-upload">
      <h2>Upload and Process File</h2>
      <input type="file" onChange={handleFileChange} />
      <select value={processingOption} onChange={handleOptionChange}>
        <option value="">Select Processing Option</option>
        <option value="slow">Slow (Traditional)</option>
        <option value="fast">Fast (Gemini AI)</option>
      </select>
      <button onClick={handleProcess} disabled={loading}>
        {loading ? 'Processing...' : 'Process File'}
      </button>
      {result && <div className="result">Result: {result}</div>}
    </div>
  );
};

export default FileUpload;