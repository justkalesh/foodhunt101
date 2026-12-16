import React, { useState, useRef, useCallback } from 'react';
import { uploadImage, deleteImage } from '../../utils/uploadImage';

interface ImageUploadProps {
  currentUrl?: string;
  onUpload: (url: string) => void;
  onMultiUpload?: (urls: string[]) => void; // For multiple file upload
  onDelete?: () => void;
  folder: 'logos' | 'menus' | 'profiles';
  label?: string;
  className?: string;
  compact?: boolean;
  multiple?: boolean; // Allow selecting multiple files
}

const ImageUpload: React.FC<ImageUploadProps> = ({
  currentUrl,
  onUpload,
  onMultiUpload,
  onDelete,
  folder,
  label = 'Upload Image',
  className = '',
  compact = false,
  multiple = false,
}) => {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('Image must be less than 10MB.');
      return;
    }

    setError(null);
    setUploading(true);

    // Show local preview immediately
    const localPreview = URL.createObjectURL(file);
    setPreview(localPreview);

    try {
      const url = await uploadImage(file, folder);

      // Delete old image if replacing
      if (currentUrl) {
        await deleteImage(currentUrl);
      }

      onUpload(url);
      setPreview(null);
      URL.revokeObjectURL(localPreview);
    } catch (err: any) {
      setError(err.message || 'Upload failed. Please try again.');
      setPreview(null);
      URL.revokeObjectURL(localPreview);
    } finally {
      setUploading(false);
    }
  }, [folder, currentUrl, onUpload]);

  const handleMultipleFiles = useCallback(async (files: File[]) => {
    const validFiles = files.filter(f => f.type.startsWith('image/') && f.size <= 10 * 1024 * 1024);
    if (validFiles.length === 0) {
      setError('No valid image files selected.');
      return;
    }

    setError(null);
    setUploading(true);
    setUploadProgress(`Uploading 0/${validFiles.length}...`);

    const uploadedUrls: string[] = [];
    try {
      for (let i = 0; i < validFiles.length; i++) {
        setUploadProgress(`Uploading ${i + 1}/${validFiles.length}...`);
        const url = await uploadImage(validFiles[i], folder);
        uploadedUrls.push(url);
      }
      onMultiUpload?.(uploadedUrls);
    } catch (err: any) {
      setError(`Upload failed after ${uploadedUrls.length}/${validFiles.length}: ${err.message}`);
      // Still report any that succeeded
      if (uploadedUrls.length > 0) onMultiUpload?.(uploadedUrls);
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  }, [folder, onMultiUpload]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (multiple && files.length > 1) {
      handleMultipleFiles(Array.from(files));
    } else {
      handleFile(files[0]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;

    if (multiple && files.length > 1) {
      handleMultipleFiles(Array.from(files));
    } else {
      handleFile(files[0]);
    }
  }, [handleFile, handleMultipleFiles, multiple]);

  const handleRemove = async () => {
    if (currentUrl) {
      await deleteImage(currentUrl);
    }
    onDelete?.();
    setPreview(null);
    setError(null);
  };

  const displayUrl = preview || currentUrl;

  const pick = () => { if (!uploading) fileInputRef.current?.click(); };
  const status = uploading ? (uploadProgress || 'Uploading…') : null;

  return (
    <div className={`field ${className}`}>
      {label && <span style={{ fontWeight: 600 }}>{label}</span>}
      {displayUrl ? (
        <div className="shotbox">
          <img src={displayUrl} alt="Current picture" style={compact ? { height: 120 } : undefined} />
          <div className="row">
            <button type="button" className="plain" onClick={pick} disabled={uploading}>{status || 'Replace'}</button>
            {!uploading && currentUrl && onDelete && <button type="button" className="plain" onClick={handleRemove}>Remove</button>}
          </div>
        </div>
      ) : (
        <button
          type="button" className={`drop ${dragOver ? 'over' : ''}`} onClick={pick} disabled={uploading}
          onDragOver={e => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)} onDrop={handleDrop}
        >
          <b>{status || (dragOver ? 'Drop it here' : multiple ? 'Choose or drop pictures' : 'Choose or drop a picture')}</b>
          <span className="soft">JPG or PNG, up to 10 MB</span>
        </button>
      )}
      <input ref={fileInputRef} type="file" accept="image/*" multiple={multiple} onChange={handleInputChange} hidden />
      {error && <p className="bad" role="alert">{error}</p>}
    </div>
  );
};

export default ImageUpload;
