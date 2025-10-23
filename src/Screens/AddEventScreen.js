import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
  SafeAreaView,
  Platform,
  StatusBar,
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { useNavigation } from '@react-navigation/native';

const { width } = Dimensions.get('window');

export default function AddEventScreen() {
  const navigation = useNavigation();
  const [title, setTitle] = useState('');
  const [type, setType] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showTypePicker, setShowTypePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedTime, setSelectedTime] = useState(new Date());
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  const eventTypes = [
    'Party', 'Concert', 'Sports', 'Conference', 'Workshop', 
    'Meetup', 'Exhibition', 'Festival', 'Wedding', 'Birthday',
    'Graduation', 'Anniversary', 'Holiday', 'Other'
  ];

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please allow access to your photo library to add images.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        aspect: [4, 3],
        quality: 0.8,
        allowsEditing: false,
      });

      if (!result.canceled) {
        setImages(prev => [...prev, ...result.assets.map(asset => asset.uri)]);
      }
    } catch (error) {
      console.error('Error picking images:', error);
      Alert.alert('Error', 'Failed to pick images. Please try again.');
    }
  };

  const removeImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!title.trim() || !type.trim()) {
      Alert.alert('Error', 'Event title and type are required.');
      return;
    }

    setLoading(true);
    try {
      const docRef = await addDoc(collection(db, 'events'), {
        title: title.trim(),
        type: type.trim(),
        location: location.trim(),
        description: description.trim(),
        images,
        userId: auth.currentUser.uid,
        username: auth.currentUser.displayName || 'Anonymous',
        userProfileImage: auth.currentUser.photoURL || null,
        createdAt: serverTimestamp(),
        eventDate: selectedDate,
        eventTime: selectedTime,
        attendees: [],
        interested: [],
      });
      console.log('Event added with ID: ', docRef.id);
      Alert.alert('Success', 'Event created successfully!', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    } catch (error) {
      console.error('Error adding event: ', error);
      Alert.alert('Error', 'Failed to create event. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#BC8F8F" />
          <Text style={styles.loadingText}>Creating event...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView 
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <Animated.View 
          style={[
            styles.header,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#BC8F8F" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Create Event</Text>
          <View style={styles.headerSpacer} />
        </Animated.View>

        <ScrollView 
          style={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Event Title */}
          <Animated.View 
            style={[
              styles.inputSection,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }]
              }
            ]}
          >
            <Text style={styles.inputLabel}>Event Title *</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="calendar-outline" size={20} color="#BC8F8F" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Enter event title"
                placeholderTextColor="#666"
                value={title}
                onChangeText={setTitle}
                maxLength={100}
              />
            </View>
          </Animated.View>

          {/* Event Type */}
          <Animated.View 
            style={[
              styles.inputSection,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }]
              }
            ]}
          >
            <Text style={styles.inputLabel}>Event Type *</Text>
            <TouchableOpacity 
              style={styles.inputWrapper}
              onPress={() => setShowTypePicker(!showTypePicker)}
            >
              <Ionicons name="pricetag-outline" size={20} color="#BC8F8F" style={styles.inputIcon} />
              <Text style={[styles.typeText, !type && styles.placeholderText]}>
                {type || 'Select event type'}
              </Text>
              <Ionicons 
                name={showTypePicker ? "chevron-up" : "chevron-down"} 
                size={20} 
                color="#BC8F8F" 
              />
            </TouchableOpacity>
            
          </Animated.View>

          {/* Location */}
          <Animated.View 
            style={[
              styles.inputSection,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }]
              }
            ]}
          >
            <Text style={styles.inputLabel}>Location</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="location-outline" size={20} color="#BC8F8F" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Enter event location"
                placeholderTextColor="#666"
                value={location}
                onChangeText={setLocation}
                maxLength={200}
              />
            </View>
          </Animated.View>

          {/* Description */}
          <Animated.View 
            style={[
              styles.inputSection,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }]
              }
            ]}
          >
            <Text style={styles.inputLabel}>Description</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="document-text-outline" size={20} color="#BC8F8F" style={styles.inputIcon} />
              <TextInput
                style={[styles.input, styles.descriptionInput]}
                placeholder="Describe your event"
                placeholderTextColor="#666"
                value={description}
                onChangeText={setDescription}
                multiline
                maxLength={500}
                textAlignVertical="top"
              />
            </View>
            <Text style={styles.characterCount}>{description.length}/500</Text>
          </Animated.View>

          {/* Image Picker */}
          <Animated.View 
            style={[
              styles.inputSection,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }]
              }
            ]}
          >
            <Text style={styles.inputLabel}>Event Photos</Text>
            <TouchableOpacity style={styles.imagePickerButton} onPress={pickImage}>
              <Ionicons name="camera" size={24} color="#BC8F8F" />
              <Text style={styles.imagePickerButtonText}>Add Photos</Text>
            </TouchableOpacity>

            {images.length > 0 && (
              <ScrollView 
                horizontal 
                style={styles.imagePreviewContainer}
                showsHorizontalScrollIndicator={false}
              >
                {images.map((image, index) => (
                  <View key={index} style={styles.imagePreviewWrapper}>
                    <Image source={{ uri: image }} style={styles.imagePreview} />
                    <TouchableOpacity 
                      style={styles.removeImageButton}
                      onPress={() => removeImage(index)}
                    >
                      <Ionicons name="close" size={16} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}
          </Animated.View>

          {/* Submit Button */}
          <Animated.View 
            style={[
              styles.submitSection,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }]
              }
            ]}
          >
            <TouchableOpacity 
              style={[
                styles.submitButton,
                (!title.trim() || !type.trim()) && styles.submitButtonDisabled
              ]} 
              onPress={handleSubmit}
              disabled={!title.trim() || !type.trim() || loading}
            >
              <Text style={[
                styles.submitButtonText,
                (!title.trim() || !type.trim()) && styles.submitButtonTextDisabled
              ]}>
                Create Event
              </Text>
              <Ionicons name="arrow-forward" size={20} color="#000" />
            </TouchableOpacity>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Event Type Modal Picker */}
      <Modal
        visible={showTypePicker}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowTypePicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Event Type</Text>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setShowTypePicker(false)}
              >
                <Ionicons name="close" size={24} color="#BC8F8F" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={eventTypes}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.modalOption,
                    type === item && styles.modalOptionSelected
                  ]}
                  onPress={() => {
                    setType(item);
                    setShowTypePicker(false);
                  }}
                >
                  <Text style={[
                    styles.modalOptionText,
                    type === item && styles.modalOptionTextSelected
                  ]}>
                    {item}
                  </Text>
                  {type === item && (
                    <Ionicons name="checkmark" size={20} color="#BC8F8F" />
                  )}
                </TouchableOpacity>
              )}
              style={styles.modalList}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d0d0d',
  },
  keyboardContainer: {
    flex: 1,
  },
  
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
    backgroundColor: '#0d0d0d',
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 22,
    backgroundColor: 'rgba(188, 143, 143, 0.1)',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    fontFamily: 'DMSans-Bold',
  },
  headerSpacer: {
    width: 44,
  },
  
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
 
  inputSection: {
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
    fontFamily: 'DMSans-Bold',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#fff',
    paddingVertical: 16,
    fontFamily: 'DMSans-Regular',
  },
  descriptionInput: {
    minHeight: 100,
    paddingTop: 16,
  },
  characterCount: {
    fontSize: 12,
    color: '#666',
    textAlign: 'right',
    marginTop: 4,
    fontFamily: 'DMSans-Regular',
  },
 
  typeText: {
    flex: 1,
    fontSize: 16,
    color: '#fff',
    fontFamily: 'DMSans-Regular',
  },
  placeholderText: {
    color: '#666',
  },
 
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
    minHeight: 300,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    fontFamily: 'DMSans-Bold',
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
    backgroundColor: 'rgba(188, 143, 143, 0.1)',
  },
  modalList: {
    flex: 1,
  },
  modalOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  modalOptionSelected: {
    backgroundColor: 'rgba(188, 143, 143, 0.1)',
  },
  modalOptionText: {
    fontSize: 16,
    color: '#fff',
    fontFamily: 'DMSans-Regular',
  },
  modalOptionTextSelected: {
    color: '#BC8F8F',
    fontFamily: 'DMSans-Bold',
  },
  
  imagePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(188, 143, 143, 0.1)',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#BC8F8F',
    borderStyle: 'dashed',
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  imagePickerButtonText: {
    color: '#BC8F8F',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
    fontFamily: 'DMSans-Bold',
  },
  imagePreviewContainer: {
    marginTop: 12,
  },
  imagePreviewWrapper: {
    position: 'relative',
    marginRight: 12,
  },
  imagePreview: {
    width: 80,
    height: 80,
    borderRadius: 12,
  },
  removeImageButton: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#ff3b30',
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  submitSection: {
    marginTop: 20,
  },
  submitButton: {
    backgroundColor: '#BC8F8F',
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#BC8F8F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  submitButtonDisabled: {
    backgroundColor: '#444',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
    marginRight: 8,
    fontFamily: 'DMSans-Bold',
  },
  submitButtonTextDisabled: {
    color: '#999',
  },
  
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0d0d0d',
  },
  loadingText: {
    color: '#BC8F8F',
    marginTop: 10,
    fontSize: 16,
    fontFamily: 'DMSans-Regular',
  },
});