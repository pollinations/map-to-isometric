import { Pollinations } from "@pollinations/sdk";
import { useAuth } from "@pollinations/sdk/react";
import { useEffect, useState } from 'react';
import Header from './components/Header';
import UploadSection from './components/UploadSection';
import PromptEditor from './components/PromptEditor';
import LoadingSpinner from './components/LoadingSpinner';
import ResultDisplay from './components/ResultDisplay';
import InfoSection from './components/InfoSection';
import Footer from './components/Footer';
import './App.css';

function App() {
  const { apiKey, error: authError, isHydrated, login, logout } = useAuth();
  const [selectedFile, setSelectedFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [locationDescription, setLocationDescription] = useState('');
  const [generatedImage, setGeneratedImage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [prompt, setPrompt] = useState(
    'isometric 3D city view with detailed buildings, streets, and urban architecture. Vibrant colors, clear architectural details, game style.'
  );

  useEffect(() => {
    const url = generatedImage?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [generatedImage]);

  const handleImageUpload = (file) => {
    if (!apiKey || isLoading) return;
    if (file && file.type.startsWith('image/')) {
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
      setGeneratedImage(null);
      setError(null);
    } else {
      setError('Please select a valid image file');
    }
  };

  const handlePaste = (event) => {
    if (!apiKey || isLoading) return;
    const image = Array.from(event.clipboardData.items).find((item) => item.type.startsWith('image/'));
    if (image) handleImageUpload(image.getAsFile());
  };

  const generateIsometric = async () => {
    if (!apiKey) return;
    if (!selectedFile) {
      setError('Please upload or paste a map image first!');
      return;
    }

    setIsLoading(true);
    setError(null);
    
    try {
      const pollinations = new Pollinations({ apiKey });
      const { url } = await pollinations.upload(selectedFile);
      let fullPrompt = `Using this location as a landmark, create it as an isometric image (buildings only) with a game-style theme park aesthetic. ${prompt}`;
      if (locationDescription.trim()) {
        fullPrompt += ` Location context: ${locationDescription.trim()}.`;
      }
      const { buffer, contentType } = await pollinations.image(fullPrompt, {
        model: "nanobanana",
        referenceImage: url,
        width: 1024,
        height: 1024,
        seed: Math.floor(Math.random() * 999999999),
      });
      const type = contentType.split(';')[0].trim();
      if (!type.startsWith('image/')) throw new Error('Pollinations returned a non-image response.');
      setGeneratedImage({ type, url: URL.createObjectURL(new Blob([buffer], { type })) });
    } catch (error) {
      if (error.status === 401) {
        logout();
        setError('Your Pollinations connection expired. Reconnect to continue.');
      } else {
        setError(`Failed to generate image: ${error.message}`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const downloadImage = () => {
    if (!generatedImage) return;
    const extension = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    }[generatedImage.type];
    const link = document.createElement('a');
    link.href = generatedImage.url;
    link.download = extension ? `isometric-map.${extension}` : 'isometric-map';
    link.click();
  };

  const resetApp = () => {
    setSelectedFile(null);
    setImagePreview(null);
    setLocationDescription('');
    setGeneratedImage(null);
    setError(null);
    setIsLoading(false);
  };

  return (
    <div className="app-container" onPaste={handlePaste}>
      <Header />

      <main>
        <button
          type="button"
          className="download-button"
          disabled={!isHydrated || isLoading}
          onClick={() => apiKey ? logout() : login()}
        >
          {apiKey ? 'Disconnect Pollinations' : 'Connect with Pollinations Pay'}
        </button>
        <p>Generation uses your Pollen balance.</p>
        {authError && <p role="alert">{authError.message}</p>}
        {error && <p className="error-message" role="alert">{error}</p>}
        {apiKey && (
          <UploadSection
            imagePreview={imagePreview}
            onImageUpload={handleImageUpload}
            locationDescription={locationDescription}
            setLocationDescription={setLocationDescription}
            isLoading={isLoading}
          />
        )}

        {apiKey && selectedFile && (
          <PromptEditor
            prompt={prompt}
            setPrompt={setPrompt}
            onGenerate={generateIsometric}
            isLoading={isLoading}
          />
        )}

        {isLoading && <LoadingSpinner />}

        {generatedImage && !isLoading && (
          <ResultDisplay
            generatedImage={generatedImage.url}
            onDownload={downloadImage}
            onReset={resetApp}
            onError={() => {
              setError('Image failed to load. Please try again.');
              setGeneratedImage(null);
            }}
          />
        )}

        <InfoSection />
      </main>

      <Footer />
    </div>
  );
}

export default App;
