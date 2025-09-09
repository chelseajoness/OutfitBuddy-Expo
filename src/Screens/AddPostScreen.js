import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Image,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons, Feather } from '@expo/vector-icons';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../firebase';
import * as ImagePicker from 'expo-image-picker';
// import RNDateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation, useRoute } from '@react-navigation/native';

const AddPostScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { event } = route.params;

  const [content, setContent] = useState('');
  const [image, setImage] = useState(null);
  const [urgency, setUrgency] = useState('thisWeek'); // default
  const [expiryDate, setExpiryDate] = useState(null);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const handleAddImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    if (!result.canceled) {
      setImage(result.uri);
    }
  };

  const handlePost = async () => {
    if (!content.trim()) return;

    try {
      const postData = {
        teamId: event.teamId,
        teamName: event.teamName,
        content,
        image,
        userId: auth.currentUser.uid,
        userName: auth.currentUser.displayName,
        createdAt: serverTimestamp(),
        likes: 0,
        urgency,
        expiryDate: expiryDate ? expiryDate.toISOString() : null,
        status: 'active'
      };

      await addDoc(collection(db, 'posts'), postData);
      navigation.navigate('PostDetail', { post: JSON.stringify(postData) });
    } catch (error) {
      console.error('Error adding post:', error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => navigation.goBack()} 
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>New Post</Text>
      </View>

      <ScrollView>
        <View style={styles.content}>
          <TextInput
            style={styles.input}
            placeholder="What's on your mind?"
            placeholderTextColor="#666"
            multiline
            value={content}
            onChangeText={setContent}
          />

          {image && (
            <Image source={{ uri: image }} style={styles.previewImage} />
          )}

          <View style={styles.pickerContainer}>
            <Text style={styles.label}>When do you need feedback?</Text>
            <View
              style={styles.picker}
            >
              <TouchableOpacity
                style={styles.urgentOption}
                onPress={() => {
                  setUrgency('urgent');
                  setShowDatePicker(true);
                }}
              >
                <Text style={styles.urgentOptionText}>Urgent</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.thisWeekOption}
                onPress={() => {
                  setUrgency('thisWeek');
                  setExpiryDate(null);
                }}
              >
                <Text style={styles.thisWeekOptionText}>This Week</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.thisMonthOption}
                onPress={() => {
                  setUrgency('thisMonth');
                  setExpiryDate(null);
                }}
              >
                <Text style={styles.thisMonthOptionText}>This Month</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.futureOption}
                onPress={() => {
                  setUrgency('future');
                  setExpiryDate(null);
                }}
              >
                <Text style={styles.futureOptionText}>Future</Text>
              </TouchableOpacity>
            </View>
          </View>

          {showDatePicker && Platform.OS === 'ios' && (
            <TextInput
              style={styles.dateInput}
              placeholder="Select Expiry Date"
              placeholderTextColor="#666"
              value={expiryDate ? expiryDate.toLocaleDateString() : ''}
              editable={false}
            />
          )}

          {showDatePicker && Platform.OS === 'android' && (
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowDatePicker(true)}
            >
              <Text style={styles.dateButtonText}>
                {expiryDate ? expiryDate.toLocaleDateString() : 'Select Expiry Date'}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity 
            style={styles.imageButton} 
            onPress={handleAddImage}
          >
            <Feather name="image" size={24} color="#BC8F8F" />
            <Text style={styles.imageButtonText}>Add Image</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.postButton, !content.trim() && styles.postButtonDisabled]} 
            onPress={handlePost}
            disabled={!content.trim()}
          >
            <Text style={styles.postButtonText}>Post</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d0d0d',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    marginRight: 15,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  content: {
    padding: 15,
  },
  input: {
    color: '#fff',
    fontSize: 16,
    minHeight: 100,
    textAlignVertical: 'top',
    marginBottom: 15,
  },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: 10,
    marginBottom: 15,
  },
  imageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderWidth: 1,
    borderColor: '#BC8F8F',
    borderRadius: 10,
    marginBottom: 15,
  },
  imageButtonText: {
    color: '#BC8F8F',
    marginLeft: 10,
    fontSize: 16,
  },
  postButton: {
    backgroundColor: '#BC8F8F',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  postButtonDisabled: {
    opacity: 0.5,
  },
  postButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  pickerContainer: {
    marginBottom: 15,
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    overflow: 'hidden',
  },
  label: {
    color: '#fff',
    fontSize: 16,
    marginBottom: 5,
    paddingHorizontal: 15,
    paddingTop: 10,
  },
  picker: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 10,
  },
  urgentOption: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: '#BC8F8F',
  },
  urgentOptionText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  thisWeekOption: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
  },
  thisWeekOptionText: {
    color: '#fff',
    fontSize: 16,
  },
  thisMonthOption: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
  },
  thisMonthOptionText: {
    color: '#fff',
    fontSize: 16,
  },
  futureOption: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
  },
  futureOptionText: {
    color: '#fff',
    fontSize: 16,
  },
  dateInput: {
    color: '#fff',
    fontSize: 16,
    minHeight: 50,
    textAlignVertical: 'center',
    marginBottom: 15,
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: '#333',
  },
  dateButton: {
    backgroundColor: '#1a1a1a',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
  },
  dateButtonText: {
    color: '#fff',
    textAlign: 'center',
  },
});

export default AddPostScreen;