import React, { useMemo, useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  SafeAreaView,
  Platform,
  StatusBar,
  Alert,
  TouchableWithoutFeedback,
  Pressable,
  Animated,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { db, auth } from '../firebase';
import { doc, updateDoc, arrayUnion, arrayRemove, getDoc, deleteDoc, setDoc, serverTimestamp } from 'firebase/firestore';

const PostDetailScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  
  const [userVote, setUserVote] = useState(null); 
  const [voteCounts, setVoteCounts] = useState({ up: 0, down: 0 });
  const [loading, setLoading] = useState(false);
  
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [optionCounts, setOptionCounts] = useState({ option1: 0, option2: 0 });
  const [optionAnimations, setOptionAnimations] = useState({});
  const [pulseAnimations, setPulseAnimations] = useState({});
  const [processingOption, setProcessingOption] = useState(false);
  
  const post = useMemo(() => {
    const postData = route.params?.post || route.params?.postString;
    
    if (typeof postData === 'string') {
      try {
        return JSON.parse(postData);
      } catch (e) {
        console.error('Error parsing post string:', e);
        return null;
      }
    }
    
    return postData || null;
  }, [route.params]);

  const loadVoteData = async () => {
    if (!post || !auth.currentUser) return;
    
    try {
      setLoading(true);
      const postRef = doc(db, 'posts', post.id);
      const postDoc = await getDoc(postRef);
      
      if (postDoc.exists()) {
        const postData = postDoc.data();
        const ups = postData.ups || [];
        const downs = postData.downs || [];
        
        setVoteCounts({
          up: ups.length,
          down: downs.length
        });
        
        const userId = auth.currentUser.uid;
        if (ups.includes(userId)) {
          setUserVote('up');
        } else if (downs.includes(userId)) {
          setUserVote('down');
        } else {
          setUserVote(null);
        }
      }
    } catch (error) {
      console.error('Error loading vote data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadOptionData = async () => {
    if (!post || !auth.currentUser) return;
    
    try {
      const postRef = doc(db, 'posts', post.id);
      const postDoc = await getDoc(postRef);
      
      if (postDoc.exists()) {
        const postData = postDoc.data();
        const option1Count = postData.option1Count || 0;
        const option2Count = postData.option2Count || 0;
        const option1SelectedBy = postData.option1SelectedBy || [];
        const option2SelectedBy = postData.option2SelectedBy || [];
        
        setOptionCounts({
          option1: option1Count,
          option2: option2Count
        });
        
        const userId = auth.currentUser.uid;
        if (option1SelectedBy.includes(userId)) {
          setSelectedOption('option1');
        } else if (option2SelectedBy.includes(userId)) {
          setSelectedOption('option2');
        } else {
          setSelectedOption(null);
        }
      }
    } catch (error) {
      console.error('Error loading option data:', error);
    }
  };

  useEffect(() => {
    if (post) {
      loadVoteData();
      loadOptionData();
    }
  }, [post]);

  if (!post) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />
        <View style={styles.errorContainer}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
          <Text style={styles.errorText}>Post not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const formatPostDate = (dateValue) => {
    try {
      if (!dateValue) return 'Date not available';
      
      if (dateValue.toDate) {
        return new Date(dateValue.toDate()).toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric'
        });
      }
      
      if (dateValue.seconds) {
        return new Date(dateValue.seconds * 1000).toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric'
        });
      }
      
      if (typeof dateValue === 'number') {
        return new Date(dateValue).toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric'
        });
      }
      
      if (typeof dateValue === 'string') {
        return new Date(dateValue).toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric'
        });
      }
      
      return 'Date not available';
    } catch (error) {
      console.error('Error formatting date:', error, 'Date value:', dateValue);
      return 'Date not available';
    }
  };

  console.log('PostDetailScreen - Post date values:', {
    createdAt: post.createdAt,
    timestamp: post.timestamp,
    createdAtType: typeof post.createdAt,
    timestampType: typeof post.timestamp
  });

  const formattedDate = formatPostDate(post.createdAt || post.timestamp);

  const handleComments = () => {
    navigation.navigate('Comments', { post: post });
  };

  const handleBack = () => navigation.goBack();

  const handleImageTap = useCallback((event) => {
    if (!post?.imageUrls || post.imageUrls.length <= 1) return;
    
    const { locationX } = event.nativeEvent;
    const screenWidth = 400; 
    
    if (locationX > screenWidth / 2) {
      setCurrentImageIndex((prev) => (prev + 1) % post.imageUrls.length);
    } else {
      setCurrentImageIndex((prev) => (prev - 1 + post.imageUrls.length) % post.imageUrls.length);
    }
  }, [post?.imageUrls]);

  const handleOption1Press = async () => {
    if (!auth.currentUser || !post || processingOption) return;
    
    setProcessingOption(true);
    const userId = auth.currentUser.uid;
    const postRef = doc(db, 'posts', post.id);
    
    try {
      const postDoc = await getDoc(postRef);
      if (!postDoc.exists()) return;
      
      const postData = postDoc.data();
      const currentOption1Count = postData.option1Count || 0;
      const currentOption1SelectedBy = postData.option1SelectedBy || [];
      const currentOption2Count = postData.option2Count || 0;
      const currentOption2SelectedBy = postData.option2SelectedBy || [];
      
      let updates = {};
      
      if (selectedOption === 'option1') {
        updates = {
          option1Count: Math.max(0, currentOption1Count - 1),
          option1SelectedBy: currentOption1SelectedBy.filter(id => id !== userId)
        };
        setSelectedOption(null);
        setOptionCounts(prev => ({ ...prev, option1: prev.option1 - 1 }));
      } else {
        updates = {
          option1Count: currentOption1Count + 1,
          option1SelectedBy: [...currentOption1SelectedBy, userId]
        };
        
        if (selectedOption === 'option2') {
          updates.option2Count = Math.max(0, currentOption2Count - 1);
          updates.option2SelectedBy = currentOption2SelectedBy.filter(id => id !== userId);
          setOptionCounts(prev => ({ ...prev, option2: prev.option2 - 1 }));
        }
        
        setSelectedOption('option1');
        setOptionCounts(prev => ({ ...prev, option1: prev.option1 + 1 }));
        
        const userDoc = await getDoc(doc(db, 'users', userId));
        const userData = userDoc.data();
        
        await setDoc(doc(db, 'notifications'), {
          type: 'option_selected',
          fromUser: userId,
          fromUserName: userData?.username || 'Someone',
          fromUserProfilePic: userData?.profilePhoto || null,
          toUser: post.userId,
          postId: post.id,
          postImage: post.imageUrls?.[0] || null,
          optionSelected: 'Option 1',
          message: `${userData?.username || 'Someone'} selected Option 1 on your post`,
          createdAt: serverTimestamp(),
          read: false
        });
      }
      
      await setDoc(postRef, updates, { merge: true });
      
    } catch (error) {
      console.error('Error selecting option 1:', error);
      Alert.alert('Error', 'Failed to select option. Please try again.');
    } finally {
      setProcessingOption(false);
    }
  };

  const handleOption2Press = async () => {
    if (!auth.currentUser || !post || processingOption) return;
    
    setProcessingOption(true);
    const userId = auth.currentUser.uid;
    const postRef = doc(db, 'posts', post.id);
    
    try {
      const postDoc = await getDoc(postRef);
      if (!postDoc.exists()) return;
      
      const postData = postDoc.data();
      const currentOption1Count = postData.option1Count || 0;
      const currentOption1SelectedBy = postData.option1SelectedBy || [];
      const currentOption2Count = postData.option2Count || 0;
      const currentOption2SelectedBy = postData.option2SelectedBy || [];
      
      let updates = {};
      
      if (selectedOption === 'option2') {
        updates = {
          option2Count: Math.max(0, currentOption2Count - 1),
          option2SelectedBy: currentOption2SelectedBy.filter(id => id !== userId)
        };
        setSelectedOption(null);
        setOptionCounts(prev => ({ ...prev, option2: prev.option2 - 1 }));
      } else {
        updates = {
          option2Count: currentOption2Count + 1,
          option2SelectedBy: [...currentOption2SelectedBy, userId]
        };
        
        if (selectedOption === 'option1') {
          updates.option1Count = Math.max(0, currentOption1Count - 1);
          updates.option1SelectedBy = currentOption1SelectedBy.filter(id => id !== userId);
          setOptionCounts(prev => ({ ...prev, option1: prev.option1 - 1 }));
        }
        
        setSelectedOption('option2');
        setOptionCounts(prev => ({ ...prev, option2: prev.option2 + 1 }));
        
        const userDoc = await getDoc(doc(db, 'users', userId));
        const userData = userDoc.data();
        
        await setDoc(doc(db, 'notifications'), {
          type: 'option_selected',
          fromUser: userId,
          fromUserName: userData?.username || 'Someone',
          fromUserProfilePic: userData?.profilePhoto || null,
          toUser: post.userId,
          postId: post.id,
          postImage: post.imageUrls?.[0] || null,
          optionSelected: 'Option 2',
          message: `${userData?.username || 'Someone'} selected Option 2 on your post`,
          createdAt: serverTimestamp(),
          read: false
        });
      }
      
      await setDoc(postRef, updates, { merge: true });
      
    } catch (error) {
      console.error('Error selecting option 2:', error);
      Alert.alert('Error', 'Failed to select option. Please try again.');
    } finally {
      setProcessingOption(false);
    }
  };

  const handleVote = async (voteType) => {
    if (!auth.currentUser || !post) return;
    
    try {
      setLoading(true);
      const postRef = doc(db, 'posts', post.id);
      const userId = auth.currentUser.uid;
      
      if (userVote === voteType) {
        if (voteType === 'up') {
          await updateDoc(postRef, {
            ups: arrayRemove(userId)
          });
          setVoteCounts(prev => ({ ...prev, up: prev.up - 1 }));
        } else {
          await updateDoc(postRef, {
            downs: arrayRemove(userId)
          });
          setVoteCounts(prev => ({ ...prev, down: prev.down - 1 }));
        }
        setUserVote(null);
      } else {
        if (userVote === 'up') {
          await updateDoc(postRef, {
            ups: arrayRemove(userId)
          });
          setVoteCounts(prev => ({ ...prev, up: prev.up - 1 }));
        } else if (userVote === 'down') {
          await updateDoc(postRef, {
            downs: arrayRemove(userId)
          });
          setVoteCounts(prev => ({ ...prev, down: prev.down - 1 }));
        }
        
        if (voteType === 'up') {
          await updateDoc(postRef, {
            ups: arrayUnion(userId)
          });
          setVoteCounts(prev => ({ ...prev, up: prev.up + 1 }));
        } else {
          await updateDoc(postRef, {
            downs: arrayUnion(userId)
          });
          setVoteCounts(prev => ({ ...prev, down: prev.down + 1 }));
        }
        
        setUserVote(voteType);
      }
    } catch (error) {
      console.error('Error voting:', error);
      Alert.alert('Error', 'Failed to vote. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleShare = () => {
    console.log('Share pressed for post:', post.id);
  };

  const handleBookmark = () => {
    console.log('Bookmark pressed for post:', post.id);
  };

  const handleDelete = () => {
    if (!auth.currentUser || !post) return;
    
    if (post.userId !== auth.currentUser.uid) {
      Alert.alert('Error', 'You can only delete your own posts.');
      return;
    }

    Alert.alert(
      'Delete Post',
      'Are you sure you want to delete this post? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: deletePost
        }
      ]
    );
  };

  const deletePost = async () => {
    try {
      setLoading(true);
      
      const postRef = doc(db, 'posts', post.id);
      await deleteDoc(postRef);
      
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(userRef, {
        posts: arrayRemove(post.id)
      });
      
      Alert.alert('Success', 'Post deleted successfully', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
      
    } catch (error) {
      console.error('Error deleting post:', error);
      Alert.alert('Error', 'Failed to delete post. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const calculatePercentages = () => {
    const total = voteCounts.up + voteCounts.down;
    if (total === 0) return { upPercent: 0, downPercent: 0 };
    
    const upPercent = Math.round((voteCounts.up / total) * 100);
    const downPercent = Math.round((voteCounts.down / total) * 100);
    
    return { upPercent, downPercent };
  };

  const { upPercent, downPercent } = calculatePercentages();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      <View style={styles.headerContainer}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={handleBack}
        >
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        
        {/* Show delete button only if user owns the post */}
        {auth.currentUser && post.userId === auth.currentUser.uid && (
          <TouchableOpacity 
            style={styles.deleteButton}
            onPress={handleDelete}
            disabled={loading}
          >
            <Ionicons name="trash-outline" size={24} color="#FF4444" />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView 
        style={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.postContainer}>
          <View style={styles.postContent}>
            <TouchableWithoutFeedback onPress={handleImageTap}>
              <View style={styles.imageContainer}>
                <Image 
                  source={{ uri: post.imageUrls?.[currentImageIndex] || post.imageUrl }} 
                  style={styles.postImage}
                  defaultSource={require('../assets/default-avatar.png')}
                />
                
                {/* Image indicators for multiple images */}
                {post.imageUrls && post.imageUrls.length > 1 && (
                  <View style={styles.imageIndicators}>
                    {post.imageUrls.map((_, index) => (
                      <View
                        key={index}
                        style={[
                          styles.indicator,
                          index === currentImageIndex && styles.activeIndicator
                        ]}
                      />
                    ))}
                  </View>
                )}
                
                <View style={styles.overlayContainer}>
                  <Text style={styles.usernameHeader}>
                    {post.username?.toUpperCase() || post.userId || 'USERNAME'}
                  </Text>
                  <Text style={styles.postTitle}>
                    {post.caption?.toUpperCase() || 'NO CAPTION'}
                  </Text>
                  <Text style={styles.dateText}>
                    {formattedDate}
                  </Text>
                </View>
              </View>
            </TouchableWithoutFeedback>

            {/* Footer Actions */}
            <View style={styles.footerContainer}>
              <View style={styles.actionContainer}>
                <View style={styles.leftActions}>
                  <TouchableOpacity 
                    style={[styles.voteButton, userVote === 'up' && styles.votedUpButton]}
                    onPress={() => handleVote('up')}
                    disabled={loading}
                  >
                    <Ionicons 
                      name="thumbs-up" 
                      size={24} 
                      color={userVote === 'up' ? '#4CAF50' : 'white'} 
                    />
                    <Text style={[styles.voteCount, userVote === 'up' && styles.votedText]}>
                      {voteCounts.up}
                    </Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={[styles.voteButton, userVote === 'down' && styles.votedDownButton]}
                    onPress={() => handleVote('down')}
                    disabled={loading}
                  >
                    <Ionicons 
                      name="thumbs-down" 
                      size={24} 
                      color={userVote === 'down' ? '#F44336' : 'white'} 
                    />
                    <Text style={[styles.voteCount, userVote === 'down' && styles.votedText]}>
                      {voteCounts.down}
                    </Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={styles.actionButton}
                    onPress={handleComments}
                  >
                    <Ionicons name="chatbubble-outline" size={24} color="white" />
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={styles.actionButton}
                    onPress={handleShare}
                  >
                    <Ionicons name="share-outline" size={24} color="white" />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity 
                  style={styles.actionButton}
                  onPress={handleBookmark}
                >
                  <Ionicons name="bookmark-outline" size={24} color="white" />
                </TouchableOpacity>
              </View>
              
              {/* Vote Percentages */}
              {(voteCounts.up > 0 || voteCounts.down > 0) && (
                <View style={styles.percentageContainer}>
                  <View style={styles.percentageBar}>
                    <View 
                      style={[
                        styles.upPercentage, 
                        { width: `${upPercent}%` }
                      ]} 
                    />
                    <View 
                      style={[
                        styles.downPercentage, 
                        { width: `${downPercent}%` }
                      ]} 
                    />
                  </View>
                  <View style={styles.percentageText}>
                    <Text style={styles.upPercentText}>👍 {upPercent}%</Text>
                    <Text style={styles.downPercentText}>👎 {downPercent}%</Text>
                  </View>
                </View>
              )}
            </View>

            {/* Option voting for multiple images - positioned under the footer */}
            {post.imageUrls && post.imageUrls.length > 1 && (
              <View style={styles.optionsSection}>
                <Text style={styles.optionsTitle}>Choose Your Option</Text>
                <View style={styles.optionsContainer}>
                  <Pressable 
                    style={({ pressed }) => [
                      styles.optionButton,
                      selectedOption === 'option1' && styles.optionButtonSelected,
                      pressed && styles.optionButtonPressed
                    ]}
                    onPress={handleOption1Press}
                    disabled={processingOption}
                  >
                    <View style={styles.optionContent}>
                      <Text style={[
                        styles.optionButtonText,
                        selectedOption === 'option1' && styles.optionButtonTextSelected
                      ]}>
                        Option 1
                      </Text>
                      <Text style={[
                        styles.optionCount,
                        selectedOption === 'option1' && styles.optionCountSelected
                      ]}>
                        {optionCounts.option1} votes
                      </Text>
                    </View>
                  </Pressable>
                  
                  <Pressable 
                    style={({ pressed }) => [
                      styles.optionButton,
                      selectedOption === 'option2' && styles.optionButtonSelected,
                      pressed && styles.optionButtonPressed
                    ]}
                    onPress={handleOption2Press}
                    disabled={processingOption}
                  >
                    <View style={styles.optionContent}>
                      <Text style={[
                        styles.optionButtonText,
                        selectedOption === 'option2' && styles.optionButtonTextSelected
                      ]}>
                        Option 2
                      </Text>
                      <Text style={[
                        styles.optionCount,
                        selectedOption === 'option2' && styles.optionCountSelected
                      ]}>
                        {optionCounts.option2} votes
                      </Text>
                    </View>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d0d0d',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  postContainer: {
    paddingHorizontal: 20,
    paddingTop: 80, 
  },
  postContent: {
    backgroundColor: '#000',
    borderRadius: 15,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    marginBottom: 20,
  },
  imageContainer: {
    height: 500, 
    position: 'relative',
  },
  postImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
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
    fontFamily: 'DMSans-Regular',
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 5,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
  },
  postTitle: {
    fontFamily: 'ArsenalSC-Regular',
    fontSize: 32,
    color: '#FFFFFF',
    marginBottom: 5,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
    textAlign: 'center',
  },
  dateText: {
    fontFamily: 'DMSans-Regular',
    fontSize: 14,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
  },
  footerContainer: {
    padding: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderTopLeftRadius: 15,
    borderTopRightRadius: 15,
  },
  actionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
  },
  leftActions: {
    flexDirection: 'row',
    gap: 15,
    alignItems: 'center',
  },
  voteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  votedUpButton: {
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  votedDownButton: {
    backgroundColor: 'rgba(244, 67, 54, 0.2)',
    borderWidth: 1,
    borderColor: '#F44336',
  },
  voteCount: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  votedText: {
    fontWeight: 'bold',
  },
  actionButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  percentageContainer: {
    marginTop: 10,
    paddingHorizontal: 15,
  },
  percentageBar: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 4,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  upPercentage: {
    height: '100%',
    backgroundColor: '#4CAF50',
  },
  downPercentage: {
    height: '100%',
    backgroundColor: '#F44336',
  },
  percentageText: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 5,
  },
  upPercentText: {
    color: '#4CAF50',
    fontSize: 12,
    fontWeight: '600',
  },
  downPercentText: {
    color: '#F44336',
    fontSize: 12,
    fontWeight: '600',
  },
  headerContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 15,
    left: 20,
    right: 20,
    zIndex: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 50, 
  },
  backButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  deleteButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 68, 68, 0.2)',
    borderWidth: 1,
    borderColor: '#FF4444',
  },
  errorText: {
    fontFamily: 'DMSans-Regular',
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  
  imageIndicators: {
    position: 'absolute',
    top: 20,
    right: 20,
    flexDirection: 'row',
    gap: 8,
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
  activeIndicator: {
    backgroundColor: '#BC8F8F',
  },
  optionsSection: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#1a1a1a',
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  optionsTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
  },
  optionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  optionButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(188, 143, 143, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(188, 143, 143, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  optionButtonSelected: {
    backgroundColor: '#BC8F8F',
    borderColor: '#BC8F8F',
    shadowColor: '#BC8F8F',
    shadowOpacity: 0.4,
  },
  optionButtonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.95 }],
  },
  optionContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  optionButtonTextSelected: {
    color: '#000000',
    fontWeight: 'bold',
  },
  optionCount: {
    color: '#BC8F8F',
    fontSize: 12,
    fontWeight: '500',
  },
  optionCountSelected: {
    color: '#000000',
    fontWeight: 'bold',
  },
});

export default PostDetailScreen;
