import React, { useState, useEffect } from 'react';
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
} from 'react-native';
// import { Icon } from '@ui-kitten/components';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { collection, addDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { useNavigation } from '@react-navigation/native';

export default function AddEventScreen() {
  const navigation = useNavigation();
  const [title, setTitle] = useState('');
  const [type, setType] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);

  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      aspect: [4, 3],
      quality: 1,
    });

    if (!result.canceled) {
      setImages(result.assets.map(asset => asset.uri));
    }
  };

  const handleSubmit = async () => {
    if (!title || !type) {
      Alert.alert('Error', 'Event title and type are required.');
      return;
    }

    setLoading(true);
    try {
      const docRef = await addDoc(collection(db, 'events'), {
        title,
        type,
        location,
        description,
        images,
        userId: auth.currentUser.uid,
        username: auth.currentUser.displayName,
        userProfileImage: auth.currentUser.photoURL,
        createdAt: new Date(),
      });
      console.log('Event added with ID: ', docRef.id);
      Alert.alert('Success', 'Event added successfully!', [
        { text: 'OK', onPress: () => navigation.navigate('EventDetails', { eventId: docRef.id }) }
      ]);
    } catch (error) {
      console.error('Error adding event: ', error);
      Alert.alert('Error', 'Failed to add event. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#3897f0" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Add Event</Text>
          <TouchableOpacity 
            onPress={handleSubmit}
            disabled={!title || !type || loading}
          >
            <Text style={[styles.postButton, (!title || !type) && styles.disabledButton]}>Post</Text>
          </TouchableOpacity>
        </View>

        <TextInput
          style={styles.input}
          placeholder="Event Title"
          placeholderTextColor="#999"
          value={title}
          onChangeText={setTitle}
        />
        <TextInput
          style={styles.input}
          placeholder="Event Type"
          placeholderTextColor="#999"
          value={type}
          onChangeText={setType}
        />
        <TextInput
          style={styles.input}
          placeholder="Location (optional)"
          placeholderTextColor="#999"
          value={location}
          onChangeText={setLocation}
        />
        <TextInput
          style={[styles.input, styles.descriptionInput]}
          placeholder="Description (optional)"
          placeholderTextColor="#999"
          value={description}
          onChangeText={setDescription}
          multiline
        />

        <TouchableOpacity style={styles.imagePickerButton} onPress={pickImage}>
          <Text style={styles.imagePickerButtonText}>Choose Images</Text>
        </TouchableOpacity>

        <ScrollView horizontal={true} style={styles.imagePreviewContainer}>
          {images.map((image, index) => (
            <Image key={index} source={{ uri: image }} style={styles.imagePreview} />
          ))}
        </ScrollView>

        <TouchableOpacity 
          style={[styles.submitButton, !title || !type ? styles.disabledButton : null]} 
          onPress={handleSubmit}
          disabled={!title || !type || loading}
        >
          <Text style={styles.submitButtonText}>Post Event</Text>
        </TouchableOpacity>
      </ScrollView>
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
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backIcon: {
    width: 24,
    height: 24,
  },
  headerTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  postButton: {
    color: '#3897f0',
    fontSize: 16,
    fontWeight: 'bold',
  },
  disabledButton: {
    color: '#999',
  },
  input: {
    backgroundColor: '#1c1c1c',
    color: 'white',
    borderRadius: 5,
    padding: 10,
    marginHorizontal: 10,
    marginTop: 10,
  },
  descriptionInput: {
    height: 100,
    textAlignVertical: 'top',
  },
  imagePickerButton: {
    backgroundColor: '#3897f0',
    padding: 10,
    borderRadius: 5,
    margin: 10,
    alignItems: 'center',
  },
  imagePickerButtonText: {
    color: 'white',
    fontWeight: 'bold',
  },
  imagePreviewContainer: {
    flexDirection: 'row',
    padding: 10,
  },
  imagePreview: {
    width: 100,
    height: 100,
    marginRight: 10,
    borderRadius: 5,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0d0d0d',
  },
  submitButton: {
    backgroundColor: '#3897f0',
    padding: 15,
    borderRadius: 5,
    margin: 10,
    alignItems: 'center',
  },
  submitButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
});