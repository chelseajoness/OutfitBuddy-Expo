import React, { useState, useEffect } from 'react';
import {
  StyleSheet, View, Text, TouchableOpacity, Image, TextInput, ScrollView, 
  SafeAreaView, Platform, StatusBar, Alert, ActivityIndicator, FlatList
} from 'react-native';

import { Ionicons, Feather } from '@expo/vector-icons';
import { db } from '../firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { useNavigation, useRoute } from '@react-navigation/native';


export default function EditPostScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { post } = route.params;

  const [images, setImages] = useState(post.imageUrls);
  const [caption, setCaption] = useState(post.caption);
  const [loading, setLoading] = useState(false);
  const [imageLinks, setImageLinks] = useState(post.imageLinks || {});
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const handleUpdatePost = async () => {
    setLoading(true);
    try {
      const postRef = doc(db, 'posts', post.id);
      await updateDoc(postRef, {
        caption: caption,
        imageLinks: imageLinks,
      });
      Alert.alert('Success', 'Post updated successfully');
      navigation.goBack();
    } catch (error) {
      console.error('Error updating post:', error);
      Alert.alert('Error', 'Failed to update post. Please try again.');
    } finally {
      setLoading(false);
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

  const handleImagePress = (event) => {
    const { locationX, locationY } = event.nativeEvent;
    const { width, height } = event.nativeEvent.layout;
    
    Alert.prompt(
      "Add Link",
      "Enter the URL for this link:",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "OK",
          onPress: (url) => {
            if (url) {
              const newLink = {
                x: locationX / width,
                y: locationY / height,
                url: url,
              };
              setImageLinks(prev => ({
                ...prev,
                [currentImageIndex]: [...(prev[currentImageIndex] || []), newLink]
              }));
            }
          }
        }
      ]
    );
  };

  const handleLinkPress = (linkIndex) => {
    Alert.alert(
      "Edit Link",
      "What would you like to do?",
      [
        {
          text: "Edit URL",
          onPress: () => editLinkUrl(linkIndex)
        },
        {
          text: "Delete Link",
          onPress: () => deleteLink(linkIndex),
          style: "destructive"
        },
        {
          text: "Cancel",
          style: "cancel"
        }
      ]
    );
  };

  const editLinkUrl = (linkIndex) => {
    const currentLinks = imageLinks[currentImageIndex] || [];
    const currentLink = currentLinks[linkIndex];

    Alert.prompt(
      "Edit Link URL",
      "Enter the new URL for this link:",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "OK",
          onPress: (newUrl) => {
            if (newUrl) {
              const updatedLinks = [...currentLinks];
              updatedLinks[linkIndex] = { ...currentLink, url: newUrl };
              setImageLinks(prev => ({
                ...prev,
                [currentImageIndex]: updatedLinks
              }));
            }
          }
        }
      ],
      "plain-text",
      currentLink.url
    );
  };

  const deleteLink = (linkIndex) => {
    const currentLinks = imageLinks[currentImageIndex] || [];
    const updatedLinks = currentLinks.filter((_, index) => index !== linkIndex);
    setImageLinks(prev => ({
      ...prev,
      [currentImageIndex]: updatedLinks
    }));
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3897f0" />
          <Text style={styles.loadingText}>Updating post...</Text>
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
          <Text style={styles.headerTitle}>Edit Post</Text>
          <TouchableOpacity onPress={handleUpdatePost}>
            <Text style={styles.postButton}>Update</Text>
          </TouchableOpacity>
        </View>
        <ScrollView>
          <TouchableOpacity onPress={handleImagePress}>
            <Image 
              source={{ uri: images[currentImageIndex] }} 
              style={styles.mainImage}
            />
            {imageLinks[currentImageIndex]?.map((link, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.linkMarker, 
                  { left: link.x * 100 + '%', top: link.y * 100 + '%' }
                ]}
                onPress={() => handleLinkPress(index)}
              >
                <Feather name="link" size={16} color="white" />
              </TouchableOpacity>
            ))}
          </TouchableOpacity>
          <FlatList
            data={images}
            renderItem={renderImageItem}
            keyExtractor={(item, index) => index.toString()}
            horizontal
            style={styles.thumbnailContainer}
          />
          <TextInput
            style={styles.captionInput}
            placeholder="Write a caption..."
            placeholderTextColor="#999"
            multiline
            value={caption}
            onChangeText={setCaption}
          />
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
  mainImage: {
    width: '100%',
    height: 300,
    resizeMode: 'cover',
  },
  thumbnailContainer: {
    marginTop: 10,
  },
  thumbnailImage: {
    width: 80,
    height: 80,
    marginRight: 10,
    borderRadius: 5,
  },
  selectedThumbnail: {
    borderWidth: 2,
    borderColor: '#3897f0',
  },
  linkMarker: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captionInput: {
    color: 'white',
    fontSize: 16,
    padding: 15,
    backgroundColor: '#333',
    borderRadius: 10,
    height: 100,
    marginTop: 20,
    marginHorizontal: 10,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: 'white',
    marginTop: 10,
  },
});
