import React, { useState, useRef, useEffect } from 'react';
import { 
  View, 
  Image, 
  TouchableOpacity, 
  Text, 
  StyleSheet, 
  ActivityIndicator, 
  Animated,
  Alert
} from 'react-native';

import { functions } from '../firebase';
import { httpsCallable } from 'firebase/functions';
import { useNavigation, useRoute } from '@react-navigation/native';

const VisualSearchScreen = () => {

  const navigation = useNavigation();
  const route = useRoute();
  const { imageUrl } = route.params;
  const [loading, setLoading] = useState(true);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [cropBounds, setCropBounds] = useState(null);
  const [error, setError] = useState(null);

  const handleBack = () => navigation.goBack();

  useEffect(() => {
    const setupImage = async () => {
      try {
        // First get image dimensions
        const imageDimensions = await new Promise((resolve, reject) => {
          Image.getSize(
            imageUrl, 
            (width, height) => {
              const imageRatio = width / height;
              let newWidth, newHeight;

              // Use percentage-based sizing
              newWidth = '90%';
              newHeight = '70%';

              resolve({
                width: newWidth,
                height: newHeight,
                originalWidth: width,
                originalHeight: height
              });
            },
            reject
          );
        });

        setImageSize(imageDimensions);

        // Call Cloud Vision API
        try {
          const getCropHints = httpsCallable(functions, 'getCropHints');
          console.log('Calling Vision API with URL:', imageUrl);
          const result = await getCropHints({ imageUrl });
          console.log('Vision API response:', result);

          if (result.data && Array.isArray(result.data)) {
            // Scale the vertices to match the display size
            const scaledVertices = result.data.map(vertex => ({
              x: (vertex.x / imageDimensions.originalWidth) * imageDimensions.width,
              y: (vertex.y / imageDimensions.originalHeight) * imageDimensions.height
            }));
            setCropBounds(scaledVertices);
          } else {
            throw new Error('Invalid API response format');
          }
        } catch (apiError) {
          console.error('API Error:', apiError);
          // Defensive fallback for imageDimensions
          const safeWidth = imageDimensions?.width || 300;
          const safeHeight = imageDimensions?.height || 250;
          const defaultSize = Math.min(safeWidth, safeHeight) * 0.8;
          const centerX = safeWidth / 2;
          const centerY = safeHeight / 2;
          const halfSize = defaultSize / 2;

          setCropBounds([
            { x: centerX - halfSize, y: centerY - halfSize },
            { x: centerX + halfSize, y: centerY - halfSize },
            { x: centerX + halfSize, y: centerY + halfSize },
            { x: centerX - halfSize, y: centerY + halfSize }
          ]);
        }
      } catch (error) {
        console.error('Setup error:', error);
        setError(error.message);
      } finally {
        setLoading(false);
      }
    };

    setupImage();
  }, [imageUrl]);

  const manipulateImage = async (imageUri) => {
    try {
      // Mock implementation since ImageCropPicker is not available
      console.log('Image manipulation requested for:', imageUri);
      // For now, just return the original image
      return imageUri;
      
      // Original ImageCropPicker code (commented out):
      // const croppedImage = await ImageCropPicker.openCropper({
      //   path: imageUri,
      //   width: 800,
      //   height: 800,
      //   cropperCircleOverlay: false,
      //   compressImageQuality: 0.7,
      // });
      // return croppedImage.path;
    } catch (error) {
      console.error('Image manipulation failed:', error);
      throw error;
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#BC8F8F" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity 
          style={styles.button} 
          onPress={handleBack}
        >
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.imageContainer, { width: imageSize.width, height: imageSize.height }]}>
        <Image 
          source={{ uri: imageUrl }} 
          style={[styles.image, { width: imageSize.width, height: imageSize.height }]} 
          resizeMode="contain"
        />
        {cropBounds && (
          <View
            style={[
              styles.cropBox,
              {
                position: 'absolute',
                left: cropBounds[0]?.x || 0,
                top: cropBounds[0]?.y || 0,
                width: ((cropBounds[2]?.x || 0) - (cropBounds[0]?.x || 0)),
                height: ((cropBounds[2]?.y || 0) - (cropBounds[0]?.y || 0)),
              }
            ]}
          >
            <View style={styles.cropBoxGrid} />
          </View>
        )}
      </View>

      <View style={styles.buttonContainer}>
        <TouchableOpacity 
          style={styles.button} 
          onPress={handleBack}
        >
          <Text style={styles.buttonText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.button, styles.primaryButton]} 
          onPress={() => {
            // Your crop logic here
          }}
          disabled={loading || !cropBounds}
        >
          <Text style={styles.buttonText}>
            Use This Crop
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d0d0d',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageContainer: {
    position: 'relative',
    overflow: 'hidden',
  },
  image: {
    resizeMode: 'contain',
  },
  cropBox: {
    borderWidth: 2,
    borderColor: '#BC8F8F',
    backgroundColor: 'rgba(188, 143, 143, 0.1)',
  },
  cropBoxGrid: {
    flex: 1,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    borderStyle: 'dashed',
  },
  buttonContainer: {
    position: 'absolute',
    bottom: 30,
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 20,
  },
  button: {
    backgroundColor: '#333',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
    minWidth: 150,
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#BC8F8F',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  errorText: {
    color: '#fff',
    fontSize: 16,
    marginBottom: 20,
  },
});

export default VisualSearchScreen;

