import React, { useMemo, useState, useEffect } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { db, auth } from '../firebase';
import { doc, updateDoc, arrayUnion, arrayRemove, getDoc } from 'firebase/firestore';

const PostDetailScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  
  // State for voting
  const [userVote, setUserVote] = useState(null); // 'up', 'down', or null
  const [voteCounts, setVoteCounts] = useState({ up: 0, down: 0 });
  const [loading, setLoading] = useState(false);
  
  // Get post data from route params - handle different ways posts might be passed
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

  // Load vote counts and check user's vote when post changes
  useEffect(() => {
    if (post) {
      loadVoteData();
    }
  }, [post]);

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
        
        // Check if current user has voted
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

  const formattedDate = post.createdAt 
    ? new Date(post.createdAt.seconds * 1000).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      }) 
    : post.timestamp 
    ? new Date(post.timestamp.seconds * 1000).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      })
    : 'Date not available';

  const handleComments = () => {
    navigation.navigate('Comments', { post: post });
  };

  const handleBack = () => navigation.goBack();

  const handleVote = async (voteType) => {
    if (!auth.currentUser || !post) return;
    
    try {
      setLoading(true);
      const postRef = doc(db, 'posts', post.id);
      const userId = auth.currentUser.uid;
      
      if (userVote === voteType) {
        // Remove vote if clicking same button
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
        // Add new vote or change vote
        if (userVote === 'up') {
          // Remove from ups, add to new type
          await updateDoc(postRef, {
            ups: arrayRemove(userId)
          });
          setVoteCounts(prev => ({ ...prev, up: prev.up - 1 }));
        } else if (userVote === 'down') {
          // Remove from downs, add to new type
          await updateDoc(postRef, {
            downs: arrayRemove(userId)
          });
          setVoteCounts(prev => ({ ...prev, down: prev.down - 1 }));
        }
        
        // Add to new vote type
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
    // TODO: Implement share functionality
    console.log('Share pressed for post:', post.id);
  };

  const handleBookmark = () => {
    // TODO: Implement bookmark functionality
    console.log('Bookmark pressed for post:', post.id);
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
      
      <TouchableOpacity 
        style={styles.backButton}
        onPress={handleBack}
      >
        <Ionicons name="arrow-back" size={24} color="white" />
      </TouchableOpacity>

      <View style={styles.postContainer}>
        <View style={styles.postContent}>
          <View style={styles.imageContainer}>
            <Image 
              source={{ uri: post.imageUrls?.[0] || post.imageUrl }} 
              style={styles.postImage}
              defaultSource={require('../assets/default-avatar.png')}
            />
            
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
                  
                  <TouchableOpacity onPress={handleComments}>
                    <Ionicons name="chatbubble-outline" size={24} color="white" />
                  </TouchableOpacity>
                  
                  <TouchableOpacity onPress={handleShare}>
                    <Ionicons name="share-outline" size={24} color="white" />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity onPress={handleBookmark}>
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
        </View>
      </View>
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
  postContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  postContent: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
    borderRadius: 10,
    overflow: 'hidden',
  },
  imageContainer: {
    flex: 1,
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
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  actionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
  },
  leftActions: {
    flexDirection: 'row',
    gap: 20,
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
  backButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 20,
    left: 20,
    zIndex: 10,
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  errorText: {
    fontFamily: 'DMSans-Regular',
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
  },
});

export default PostDetailScreen;
