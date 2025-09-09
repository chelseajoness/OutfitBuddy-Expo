import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet, View, Text, TouchableOpacity, Image, TextInput, ScrollView, 
  SafeAreaView, Platform, StatusBar, Alert, ActivityIndicator, Dimensions, FlatList
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { collection, addDoc, serverTimestamp, doc, getDoc, updateDoc, arrayUnion } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

export default function UploadScreen({ navigation }) {
  console.log('UploadScreen mounted');
  
  const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

  const [images, setImages] = useState([]);
  const [caption, setCaption] = useState('');
  const [loading, setLoading] = useState(false);
  const [userData, setUserData] = useState(null);
  const [links, setLinks] = useState([]);
  const [currentLink, setCurrentLink] = useState({ x: 0, y: 0, url: '', label: '' });
  const imageRef = useRef(null);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
  const [imageLinks, setImageLinks] = useState({});
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [textColors, setTextColors] = useState({
    username: '#FFFFFF',
    caption: '#FFFFFF',
    date: '#FFFFFF'
  });
  const [currentFilter, setCurrentFilter] = useState('normal');
  const [aspectRatio, setAspectRatio] = useState(1);
  const [location, setLocation] = useState('');



  const filters = {
    normal: [],
    grayscale: [{ saturate: 0 }],
    sepia: [{ sepia: 1 }],
    warm: [
      { brightness: 1.1 },
      { saturate: 1.2 },
      { contrast: 1.1 }
    ],
    cool: [
      { brightness: 1 },
      { saturate: 0.8 },
      { contrast: 1.1 }
    ],
    vintage: [
      { saturate: 0.8 },
      { contrast: 1.2 },
      { sepia: 0.3 }
    ]
  };

  useEffect(() => {
    (async () => {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Sorry, we need camera roll permissions to make this work!');
      }
    })();
    fetchUserData();
  }, []);

  const fetchUserData = async () => {
    try {
      if (auth.currentUser) {
        const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
        if (userDoc.exists()) {
          setUserData(userDoc.data());
        }
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
    }
  };

  const clearScreen = () => {
    setImages([]);
    setCaption('');
    setLocation('');
    setLinks([]);
    setCurrentLink({ x: 0, y: 0, url: '', label: '' });
    setImageDimensions({ width: 0, height: 0 });
    setImageLinks({});
    setCurrentImageIndex(0);
    setTextColors({
      username: '#FFFFFF',
      caption: '#FFFFFF',
      date: '#FFFFFF'
    });
    setCurrentFilter('normal');
    setAspectRatio(1);
  };

  const reorderImages = (fromIndex, toIndex) => {
    const newImages = [...images];
    const [movedImage] = newImages.splice(fromIndex, 1);
    newImages.splice(toIndex, 0, movedImage);
    setImages(newImages);
    
    // Update current image index if needed
    if (currentImageIndex === fromIndex) {
      setCurrentImageIndex(toIndex);
    } else if (currentImageIndex > fromIndex && currentImageIndex <= toIndex) {
      setCurrentImageIndex(currentImageIndex - 1);
    } else if (currentImageIndex < fromIndex && currentImageIndex >= toIndex) {
      setCurrentImageIndex(currentImageIndex + 1);
    }
  };

  const removeImage = (index) => {
    const newImages = images.filter((_, i) => i !== index);
    setImages(newImages);
    
    // Adjust current image index
    if (newImages.length === 0) {
      setCurrentImageIndex(0);
    } else if (currentImageIndex >= newImages.length) {
      setCurrentImageIndex(newImages.length - 1);
    }
  };

  const moveImageUp = (index) => {
    if (index > 0) {
      reorderImages(index, index - 1);
    }
  };

  const moveImageDown = (index) => {
    if (index < images.length - 1) {
      reorderImages(index, index + 1);
    }
  };

  // Clear screen when it loses focus (user navigates away)
  useFocusEffect(
    React.useCallback(() => {
      // This runs when the screen comes into focus
      // We don't clear here, just when leaving
      
      return () => {
        // This runs when the screen loses focus (user navigates away)
        clearScreen();
      };
    }, [])
  );

  const pickImages = async () => {
    console.log('pickImages function called');
    try {
      let result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        aspect: [9, 16], // Match the post aspect ratio (portrait)
        quality: 1,
        allowsEditing: false, // Disable editing for multiple selection
      });

      if (!result.canceled) {
        setImages(result.assets.map(asset => asset.uri));
      }
    } catch (error) {
      console.error('Error picking images:', error);
      Alert.alert('Error', 'Failed to pick images. Please try again.');
    }
  };

  const uploadImage = async (uri) => {
    const response = await fetch(uri);
    const blob = await response.blob();
    const storage = getStorage();
    const imageName = `posts/${auth.currentUser.uid}/${Date.now()}_${Math.random().toString(36).substring(7)}.jpg`;
    const imageRef = ref(storage, imageName);
    await uploadBytes(imageRef, blob);
    return await getDownloadURL(imageRef);
  };

  const handleUpload = async () => {
    if (images.length === 0) {
      Alert.alert('Error', 'Please select at least one image');
      return;
    }

    if (!caption.trim()) {
      Alert.alert('Error', 'Please add a caption');
      return;
    }

    // Check if user is authenticated
    if (!auth.currentUser) {
      Alert.alert('Error', 'You must be logged in to upload posts');
      return;
    }

    setLoading(true);

    try {
      const imageUrls = await Promise.all(images.map(uploadImage));

      const postDoc = await addDoc(collection(db, 'posts'), {
        userId: auth.currentUser.uid,
        username: userData?.username || auth.currentUser.displayName || 'Anonymous',
        userProfileImage: userData?.profilePhoto || null,
        caption: caption,
        imageUrls: imageUrls,
        imageLinks: imageLinks,
        createdAt: new Date().toISOString(),
        likes: 0,
        comments: [],
        links: links,
        textColors: textColors,
        location: location.trim() || null
      });

      // Update user's posts array
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        posts: arrayUnion(postDoc.id)
      });

      Alert.alert('Success', 'Post uploaded successfully', [
        { 
          text: 'View Profile', 
          onPress: () => navigation.navigate('MainTabs')
        },
        { 
          text: 'Upload Another', 
          onPress: () => {
            clearScreen();
          }
        }
      ]);
    } catch (error) {
      console.error('Error uploading post:', error);
      Alert.alert('Error', 'Failed to upload post. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleImageLayout = (event) => {
    const { width, height } = event.nativeEvent.layout;
    setImageDimensions({ width, height });
  };

  const handleImagePress = (event) => {
    if (images.length > 0) {
      const { locationX, locationY } = event.nativeEvent;
      const { width, height } = imageDimensions;
      const newLink = {
        x: locationX / width,
        y: locationY / height,
        url: '',
        label: '',
      };

      Alert.prompt(
        "Add Link",
        "Enter the URL for this link:",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "OK",
            onPress: (url) => {
              Alert.prompt(
                "Add Label",
                "Enter a label for this link:",
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "OK",
                    onPress: (label) => {
                      setImageLinks(prev => ({
                        ...prev,
                        [currentImageIndex]: [
                          ...(prev[currentImageIndex] || []),
                          { ...newLink, url, label }
                        ]
                      }));
                    }
                  }
                ]
              );
            }
          }
        ]
      );
    }
  };

  const renderImageItem = ({ item, index }) => (
    <TouchableOpacity onPress={() => setCurrentImageIndex(index)}>
      <Image 
        source={{ uri: item }} 
        style={[
          styles.thumbnailImage,
          index === currentImageIndex && styles.selectedThumbnail
        ]} 
      />
    </TouchableOpacity>
  );

  const ColorPickerButton = ({ label, currentColor, onSelect }) => {
    const colors = [
      { name: 'White', value: '#FFFFFF' },
      { name: 'Black', value: '#000000' },
      { name: 'Red', value: '#FF0000' },
      { name: 'Green', value: '#00FF00' },
      { name: 'Blue', value: '#0000FF' },
      { name: 'Yellow', value: '#FFFF00' },
      { name: 'Pink', value: '#FF69B4' },
      { name: 'Orange', value: '#FFA500' },
    ];

    const showColorPicker = () => {
      Alert.alert(
        `Select ${label} Color`,
        'Choose a color:',
        [
          { text: 'Cancel', style: 'cancel' },
          ...colors.map(color => ({
            text: color.name,
            onPress: () => onSelect(color.value)
          }))
        ]
      );
    };

    return (
      <TouchableOpacity 
        style={styles.colorPickerContainer}
        onPress={showColorPicker}
      >
        <Text style={styles.colorPickerLabel}>{label} Color:</Text>
        <View style={[styles.colorPreview, { backgroundColor: currentColor }]} />
      </TouchableOpacity>
    );
  };

  const currentDate = new Date().toLocaleDateString('en-US', {
    month: '2-digit',
    day: '2-digit',
    year: '2-digit'
  });

  const cropImage = async () => {
    try {
      if (images.length === 0 || !images[currentImageIndex]) {
        Alert.alert('Error', 'No image to crop. Please select an image first.');
        return;
      }

      // Show cropping options
      Alert.alert(
        'Crop Image',
        'Choose cropping option:',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Crop to Square', 
            onPress: () => cropImageToAspect(1, 1) 
          },
          { 
            text: 'Crop to Portrait (9:16)', 
            onPress: () => cropImageToAspect(9, 16) 
          },
          { 
            text: 'Crop to Landscape (16:9)', 
            onPress: () => cropImageToAspect(16, 9) 
          },
          { 
            text: 'Free Crop', 
            onPress: () => cropImageFree() 
          }
        ]
      );

    } catch (error) {
      console.error('Error in crop function:', error);
      Alert.alert('Error', 'Failed to crop image. Please try again.');
    }
  };

  const cropImageToAspect = async (widthRatio, heightRatio) => {
    try {
      setLoading(true);
      
      const currentImageUri = images[currentImageIndex];
      if (!currentImageUri) return;

      // Get image info first
      const imageInfo = await ImageManipulator.manipulateAsync(
        currentImageUri,
        [],
        { format: ImageManipulator.SaveFormat.JPEG, compress: 1 }
      );

      // Calculate crop dimensions to maintain aspect ratio
      const { width, height } = imageInfo;
      let cropWidth, cropHeight, cropX, cropY;

      if (width / height > widthRatio / heightRatio) {
        // Image is wider than target ratio, crop width
        cropHeight = height;
        cropWidth = (height * widthRatio) / heightRatio;
        cropX = (width - cropWidth) / 2;
        cropY = 0;
      } else {
        // Image is taller than target ratio, crop height
        cropWidth = width;
        cropHeight = (width * heightRatio) / widthRatio;
        cropX = 0;
        cropY = (height - cropHeight) / 2;
      }

      // Perform the crop
      const croppedImage = await ImageManipulator.manipulateAsync(
        currentImageUri,
        [
          {
            crop: {
              originX: Math.round(cropX),
              originY: Math.round(cropY),
              width: Math.round(cropWidth),
              height: Math.round(cropHeight)
            }
          }
        ],
        { 
          format: ImageManipulator.SaveFormat.JPEG, 
          compress: 0.9 
        }
      );

      // Update the image in the array
      const newImages = [...images];
      newImages[currentImageIndex] = croppedImage.uri;
      setImages(newImages);

      Alert.alert('Success', 'Image cropped successfully!');
    } catch (error) {
      console.error('Error cropping image:', error);
      Alert.alert('Error', 'Failed to crop image. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const cropImageFree = async () => {
    try {
      setLoading(true);
      
      const currentImageUri = images[currentImageIndex];
      if (!currentImageUri) return;

      // For free crop, we'll use ImagePicker with editing enabled
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: undefined, // Allow free aspect ratio
        quality: 1,
        base64: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const newImages = [...images];
        newImages[currentImageIndex] = result.assets[0].uri;
        setImages(newImages);
        
        // Update dimensions if available
        if (result.assets[0].width && result.assets[0].height) {
          setImageDimensions({
            width: result.assets[0].width,
            height: result.assets[0].height
          });
        }
        
        Alert.alert('Success', 'Image cropped successfully!');
      }
    } catch (error) {
      console.error('Error in free crop:', error);
      Alert.alert('Error', 'Failed to crop image. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const editIndividualImage = async (imageIndex) => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [9, 16], // Match the post aspect ratio (portrait)
        quality: 1,
        base64: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const newImages = [...images];
        newImages[imageIndex] = result.assets[0].uri;
        setImages(newImages);
        
        // Update current image index if editing the currently viewed image
        if (imageIndex === currentImageIndex) {
          setImageDimensions({
            width: result.assets[0].width,
            height: result.assets[0].height
          });
        }
      }
    } catch (error) {
      console.error('Error editing image:', error);
      Alert.alert('Error', 'Failed to edit image. Please try again.');
    }
  };

  const EditingTools = ({ onFilterChange, onCropPress }) => (
    <View style={styles.editingToolsContainer}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <TouchableOpacity 
          style={styles.editButton} 
          onPress={onCropPress}
        >
          <Ionicons name="crop" size={24} color="white" />
          <Text style={styles.editButtonText}>Crop</Text>
        </TouchableOpacity>
        
        {Object.keys(filters).map((filter) => (
          <TouchableOpacity
            key={filter}
            style={[
              styles.filterButton,
              currentFilter === filter && styles.filterButtonActive
            ]}
            onPress={() => onFilterChange(filter)}
          >
            <Text style={styles.filterButtonText}>
              {filter.charAt(0).toUpperCase() + filter.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#BC8F8F" />
          <Text style={styles.loadingText}>Uploading post...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>New Post</Text>
          <TouchableOpacity onPress={handleUpload}>
            <Text style={styles.postButton}>Post</Text>
          </TouchableOpacity>
        </View>
        <ScrollView>
          {/* Image Carousel for Multiple Images */}
          {images.length > 1 && (
            <View style={styles.imageCarousel}>
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.carouselContent}
              >
                {images.map((image, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.carouselImage,
                      currentImageIndex === index && styles.carouselImageActive
                    ]}
                    onPress={() => setCurrentImageIndex(index)}
                  >
                    <Image 
                      source={{ uri: image }} 
                      style={styles.carouselThumbnail}
                    />
                    {currentImageIndex === index && (
                      <View style={styles.carouselIndicator}>
                        <Ionicons name="checkmark-circle" size={20} color="white" />
                      </View>
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
          
          {images.length === 0 ? (
            <View style={styles.noImagesContainer}>
              <TouchableOpacity 
                style={styles.selectImagesButton}
                onPress={pickImages}
              >
                <Ionicons name="images" size={48} color="#BC8F8F" />
                <Text style={styles.selectImagesTitle}>Select Images</Text>
                <Text style={styles.selectImagesSubtitle}>Tap to choose photos for your post</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.previewContainer}>
              {/* Main Image Preview */}
              <TouchableOpacity onPress={handleImagePress}>
                <View style={styles.imageContainer}>
                  <Image 
                    source={{ uri: images[currentImageIndex] }} 
                    style={styles.mainImage}
                    onLayout={handleImageLayout}
                  />
                  
                  {/* Image Counter for Multiple Images */}
                  {images.length > 1 && (
                    <View style={styles.imageCounter}>
                      <Text style={styles.imageCounterText}>
                        {currentImageIndex + 1} / {images.length}
                      </Text>
                    </View>
                  )}
                  
                  {/* Overlay Text */}
                  <View style={styles.overlayContainer}>
                    <Text style={[
                      styles.usernameHeader,
                      { color: textColors.username }
                    ]}>
                      {userData?.username?.toUpperCase() || 'USERNAME'}
                    </Text>
                    <Text style={[
                      styles.postTitle,
                      { color: textColors.caption }
                    ]}>
                      {caption.toUpperCase() || 'YOUR CAPTION'}
                    </Text>
                    <Text style={[
                      styles.dateText,
                      { color: textColors.date }
                    ]}>
                      {currentDate}
                    </Text>
                  </View>

                  {/* Link Markers */}
                  {imageLinks[currentImageIndex]?.map((link, index) => (
                    <View 
                      key={index} 
                      style={[
                        styles.linkMarker, 
                        { left: link.x * 100 + '%', top: link.y * 100 + '%' }
                      ]}
                    >
                      <Ionicons name="link" size={16} color="white" />
                    </View>
                  ))}
                </View>
              </TouchableOpacity>



              <EditingTools
                onFilterChange={async (filterName) => {
                  setCurrentFilter(filterName);
                  // Note: Filter functionality would need react-native-image-manipulator
                  // For now, just update the filter state
                }}
                onCropPress={cropImage}
              />

              {/* Add More Images Button */}
              <TouchableOpacity 
                style={styles.addMoreButton}
                onPress={pickImages}
              >
                <Ionicons name="add" size={24} color="white" />
                <Text style={styles.addMoreButtonText}>Add More Images</Text>
              </TouchableOpacity>

              {/* Image Management Section */}
              {images.length > 1 && (
                <View style={styles.imageManagementContainer}>
                  <Text style={styles.sectionTitle}>Image Order</Text>
                  <Text style={styles.sectionSubtitle}>Drag to reorder or use arrows</Text>
                  
                  {images.map((image, index) => (
                    <View key={index} style={styles.imageItem}>
                      <Image source={{ uri: image }} style={styles.thumbnailImage} />
                      <View style={styles.imageItemInfo}>
                        <Text style={styles.imageItemText}>Image {index + 1}</Text>
                        <Text style={styles.imageItemSubtext}>
                          {index === currentImageIndex ? 'Currently viewing' : 'Tap to view'}
                        </Text>
                      </View>
                      
                      <View style={styles.imageItemActions}>
                        <TouchableOpacity 
                          style={[styles.actionButton, index === 0 && styles.actionButtonDisabled]}
                          onPress={() => moveImageUp(index)}
                          disabled={index === 0}
                        >
                          <Ionicons name="arrow-up" size={20} color={index === 0 ? "#666" : "white"} />
                        </TouchableOpacity>
                        
                        <TouchableOpacity 
                          style={[styles.actionButton, index === images.length - 1 && styles.actionButtonDisabled]}
                          onPress={() => moveImageDown(index)}
                          disabled={index === images.length - 1}
                        >
                          <Ionicons name="arrow-down" size={20} color={index === images.length - 1 ? "#666" : "white"} />
                        </TouchableOpacity>
                        
                        <TouchableOpacity 
                          style={styles.actionButton}
                          onPress={() => setCurrentImageIndex(index)}
                        >
                          <Ionicons name="eye" size={20} color="white" />
                        </TouchableOpacity>
                        
                        <TouchableOpacity 
                          style={styles.actionButton}
                          onPress={() => editIndividualImage(index)}
                        >
                          <Ionicons name="crop" size={20} color="white" />
                        </TouchableOpacity>
                        
                        <TouchableOpacity 
                          style={styles.actionButton}
                          onPress={() => removeImage(index)}
                        >
                          <Ionicons name="trash" size={20} color="#ff3b30" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* Link Instructions */}
              <Text style={styles.linkInstructions}>
                Click on the image to attach a link
              </Text>

              <TextInput
                style={styles.captionInput}
                placeholder="Write a caption..."
                placeholderTextColor="#999"
                multiline
                value={caption}
                onChangeText={setCaption}
              />

              <TextInput
                style={styles.locationInput}
                placeholder="Add location (optional)..."
                placeholderTextColor="#999"
                value={location}
                onChangeText={setLocation}
              />

              <ColorPickerButton 
                label="Username"
                currentColor={textColors.username}
                onSelect={(color) => setTextColors(prev => ({ ...prev, username: color }))}
              />
              
              <ColorPickerButton 
                label="Caption"
                currentColor={textColors.caption}
                onSelect={(color) => setTextColors(prev => ({ ...prev, caption: color }))}
              />
              
              <ColorPickerButton 
                label="Date"
                currentColor={textColors.date}
                onSelect={(color) => setTextColors(prev => ({ ...prev, date: color }))}
              />
            </View>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0d0d0d',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  container: {
    flex: 1,
    backgroundColor: '#0d0d0d',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  postButton: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  imagePicker: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 300,
    backgroundColor: '#333',
    marginBottom: 20,
    marginHorizontal: 20,
    borderRadius: 20,
  },
  imagePickerText: {
    color: 'white',
    fontSize: 18,
  },
  captionInput: {
    color: 'white',
    fontSize: 16,
    padding: 15,
    backgroundColor: '#333',
    borderRadius: 10,
    height: 100,
    marginTop: 10,
    marginHorizontal: 10,
    textAlignVertical: 'top',
  },
  locationInput: {
    color: 'white',
    fontSize: 16,
    padding: 15,
    backgroundColor: '#333',
    borderRadius: 10,
    height: 50,
    marginTop: 10,
    marginHorizontal: 10,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#999',
    fontSize: 16,
  },
  mainImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  thumbnailImage: {
    width: 80,
    height: 80,
    marginRight: 10,
    borderRadius: 5,
  },
  selectedThumbnail: {
    borderWidth: 2,
    borderColor: '#BC8F8F',
  },
  linkMarker: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    transform: [
      { translateX: -15 },
      { translateY: -15 }
    ],
  },
  colorPickerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#333',
    marginTop: 10,
    marginHorizontal: 10,
    borderRadius: 10,
  },
  imageCounter: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
  },
  imageCounterText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  imageCarousel: {
    marginTop: 20,
    marginBottom: 10,
    paddingHorizontal: 20,
  },
  carouselContent: {
    paddingHorizontal: 10,
  },
  carouselImage: {
    marginHorizontal: 5,
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
  },
  carouselImageActive: {
    borderWidth: 3,
    borderColor: '#BC8F8F',
  },
  carouselThumbnail: {
    width: 80,
    height: 80,
    borderRadius: 10,
  },
  carouselIndicator: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: '#BC8F8F',
    borderRadius: 10,
  },
  imageNavigation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginTop: 10,
  },

  imageManagementContainer: {
    marginTop: 20,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  sectionSubtitle: {
    color: '#999',
    fontSize: 14,
    marginBottom: 15,
  },
  imageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#333',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  imageItemInfo: {
    flex: 1,
    marginLeft: 10,
  },
  imageItemText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  imageItemSubtext: {
    color: '#999',
    fontSize: 12,
    marginTop: 2,
  },
  imageItemActions: {
    flexDirection: 'row',
    gap: 5,
  },
  actionButton: {
    padding: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 15,
  },
  actionButtonDisabled: {
    opacity: 0.5,
  },
  colorPickerLabel: {
    color: 'white',
    flex: 1,
    fontSize: 16,
  },
  colorPreview: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: 'white',
  },
  previewContainer: {
    width: '90%',
    alignSelf: 'center',
    marginTop: 20,
  },
  imageContainer: {
    width: '90%',
    height: 400,
    alignSelf: 'center',
    position: 'relative',
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  overlayContainer: {
    position: 'absolute',
    top: 20,
    left: 0,
    right: 0,
    padding: 20,
    alignItems: 'center',
  },
  usernameHeader: {
    fontSize: 14,
    marginBottom: 5,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
    textTransform: 'uppercase',
  },
  postTitle: {
    fontSize: 32,
    marginBottom: 5,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
    textAlign: 'center',
    textTransform: 'uppercase',
    paddingHorizontal: 10,
  },
  dateText: {
    fontSize: 14,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
  },
  linkInstructions: {
    color: 'white',
    textAlign: 'center',
    marginVertical: 15,
    fontSize: 16,
  },
  editingToolsContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    padding: 10,
    marginVertical: 10,
    borderRadius: 10,
  },
  editButton: {
    backgroundColor: '#333',
    padding: 12,
    borderRadius: 8,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    minWidth: 80,
  },
  editButtonText: {
    color: 'white',
    marginLeft: 5,
    fontSize: 14,
  },
  filterButton: {
    backgroundColor: '#333',
    padding: 12,
    borderRadius: 8,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 80,
  },
  filterButtonText: {
    color: 'white',
    fontSize: 14,
  },
  filterButtonActive: {
    backgroundColor: '#BC8F8F',
  },
  addMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#BC8F8F',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 10,
    marginTop: 20,
    marginHorizontal: 20,
  },
  addMoreButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 10,
  },
  noImagesContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 100,
  },
  selectImagesButton: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    backgroundColor: '#333',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#BC8F8F',
    borderStyle: 'dashed',
  },
  selectImagesTitle: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 15,
    marginBottom: 5,
  },
  selectImagesSubtitle: {
    color: '#999',
    fontSize: 14,
    textAlign: 'center',
  },
});
