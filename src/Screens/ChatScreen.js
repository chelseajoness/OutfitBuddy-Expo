import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  Image,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { Ionicons, Feather, AntDesign } from '@expo/vector-icons';
import { db, auth } from '../firebase';
import {
  collection,
  query as firestoreQuery,
  where,
  onSnapshot,
  addDoc,
  serverTimestamp,
  doc,
  getDoc,
  getDocs,
  setDoc,
  orderBy,
  limit
} from 'firebase/firestore';
import debounce from 'lodash/debounce';
import { useNavigation } from '@react-navigation/native';

const SearchModal = ({ visible, onClose, recentSearches, searchResults, loading, onUserSelect, handleSearch }) => {
  const [searchText, setSearchText] = useState('');
  const [showRecents, setShowRecents] = useState(true);

  const handleSearchInput = (text) => {
    setSearchText(text);
    if (text.length > 0) {
      setShowRecents(false);
      handleSearch(text);
    } else {
      setShowRecents(true);
    }
  };

  const handleBack = () => {
    console.log('Back button pressed');
    setSearchText('');
    setShowRecents(true);
    onClose && onClose();
  };

  const renderRecentItem = ({ item }) => (
    <TouchableOpacity 
      style={styles.recentItem}
      onPress={() => onUserSelect(item)}
    >
      <Image source={{ uri: item.profilePhoto }} style={styles.recentAvatar} />
      <View style={styles.recentInfo}>
        <Text style={styles.recentUsername}>{item.username}</Text>
        <Text style={styles.recentName}>{item.fullName}</Text>
      </View>
    </TouchableOpacity>
  );

  const renderSearchResult = ({ item }) => (
    <TouchableOpacity 
      style={styles.searchResultItem}
      onPress={() => onUserSelect(item)}
    >
      <Image source={{ uri: item.profilePhoto }} style={styles.avatar} />
      <View style={styles.userInfo}>
        <Text style={styles.username}>{item.username}</Text>
        <Text style={styles.fullName}>{item.fullName}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={handleBack}
    >
      <SafeAreaView style={styles.searchModalContainer}>
        <View style={styles.searchHeader}>
          <TouchableOpacity 
            onPress={handleBack}
            style={styles.backButton}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
          <View style={styles.searchInputContainer}>
            <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
            <TextInput
              style={styles.searchModalInput}
              placeholder="Search"
              placeholderTextColor="#666"
              value={searchText}
              onChangeText={(text) => {
                setSearchText(text);
                handleSearch(text);
              }}
              autoFocus
            />
          </View>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#0095f6" style={styles.loader} />
        ) : showRecents ? (
          <View style={styles.recentsContainer}>
            <Text style={styles.sectionTitle}>Recent</Text>
            <FlatList
              data={recentSearches}
              renderItem={renderRecentItem}
              keyExtractor={item => item.id}
              showsVerticalScrollIndicator={false}
            />
          </View>
        ) : (
          <FlatList
            data={searchResults}
            renderItem={renderSearchResult}
            keyExtractor={item => item.id}
            showsVerticalScrollIndicator={false}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
};

export default function ChatScreen() {
  const [chats, setChats] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [chatName, setChatName] = useState('');
  const [recentSearches, setRecentSearches] = useState([]);
  const navigation = useNavigation();

  useEffect(() => {
    fetchChats();
    loadRecentSearches();
  }, []);

  const fetchChats = () => {
    const q = firestoreQuery(
      collection(db, 'chats'),
      where('participants', 'array-contains', auth.currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const chatPromises = snapshot.docs.map(async (doc) => {
        const chatData = doc.data();
        const otherParticipants = chatData.participants.filter(
          id => id !== auth.currentUser.uid
        );

        // Fetch last message
        const messagesQuery = firestoreQuery(
          collection(db, 'chats', doc.id, 'messages'),
          orderBy('timestamp', 'desc'),
          limit(1)
        );
        const messageSnapshot = await getDocs(messagesQuery);
        const lastMessage = messageSnapshot.docs[0]?.data() || null;

        // Fetch other participants' data
        const participantPromises = otherParticipants.map(async (userId) => {
          const userDoc = await getDoc(doc(db, 'users', userId));
          return { id: userId, ...userDoc.data() };
        });
        const participants = await Promise.all(participantPromises);

        return {
          id: doc.id,
          ...chatData,
          participants,
          lastMessage,
        };
      });

      const chatsWithDetails = await Promise.all(chatPromises);
      setChats(chatsWithDetails);
      setLoading(false);
    });

    return unsubscribe;
  };

  const searchUsers = async (searchQuery) => {
    if (searchQuery.length < 1) {
      setSearchResults([]);
      return;
    }

    try {
      const usersRef = collection(db, 'users');
      const q = firestoreQuery(
        usersRef,
        where('username', '>=', searchQuery.toLowerCase()),
        where('username', '<=', searchQuery.toLowerCase() + '\uf8ff'),
        limit(20)
      );

      const snapshot = await getDocs(q);
      const results = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(user => user.id !== auth.currentUser.uid);
      
      setSearchResults(results);
    } catch (error) {
      console.error('Search error:', error);
      Alert.alert('Error', 'Failed to search users');
    }
  };

  const toggleUserSelection = (user) => {
    setSelectedUsers(prev => {
      if (prev.some(u => u.id === user.id)) {
        return prev.filter(u => u.id !== user.id);
      } else {
        return [...prev, user];
      }
    });
  };

  const createNewChat = async () => {
    if (selectedUsers.length === 0) {
      Alert.alert('Error', 'Please select at least one user');
      return;
    }

    try {
      const participants = [auth.currentUser.uid, ...selectedUsers.map(u => u.id)];
      const chatData = {
        participants,
        createdAt: serverTimestamp(),
        createdBy: auth.currentUser.uid,
        name: chatName || null,
        isGroup: participants.length > 2,
        lastMessage: null,
      };

      const chatRef = await addDoc(collection(db, 'chats'), chatData);
      
      // Add to recent searches
      addToRecentSearches(selectedUsers);
      
      // Reset and close modal
      setSelectedUsers([]);
      setChatName('');
      setModalVisible(false);
      
      // Navigate to new chat
      navigation.navigate('ChatDetail', { chatId: chatRef.id });
    } catch (error) {
      console.error('Error creating chat:', error);
      Alert.alert('Error', 'Failed to create chat');
    }
  };

  const renderChatItem = ({ item }) => {
    const otherParticipant = item.participants[0];
    const isGroup = item.participants.length > 1;
    const chatTitle = isGroup ? item.name : otherParticipant.username;
    
    return (
      <TouchableOpacity
        style={styles.chatItem}
        onPress={() => navigation.navigate('ChatRoom', { 
          chatId: item.id,
          chatName: chatTitle,
          participants: item.participants
        })}
      >
        <Image 
          source={{ uri: isGroup ? item.groupPhoto || defaultGroupPhoto : otherParticipant.profilePhoto }}
          style={styles.avatar}
        />
        <View style={styles.chatInfo}>
          <Text style={styles.chatName}>{chatTitle}</Text>
          {item.lastMessage && (
            <Text style={styles.lastMessage} numberOfLines={1}>
              {item.lastMessage.text}
            </Text>
          )}
        </View>
        <Text style={styles.timeStamp}>
          {item.lastMessage?.timestamp?.toDate().toLocaleTimeString()}
        </Text>
      </TouchableOpacity>
    );
  };

  const handleSearch = useCallback(
    debounce(async (query) => {
      if (query.length < 1) {
        setSearchResults([]);
        return;
      }
      setLoading(true);
      try {
        await searchUsers(query);
      } catch (error) {
        console.error('Search error:', error);
        Alert.alert('Error', 'Failed to search users');
      } finally {
        setLoading(false);
      }
    }, 300),
    []
  );

  const addToRecentSearches = async (user) => {
    try {
      const recentRef = doc(db, 'users', auth.currentUser.uid, 'recentSearches', user.id);
      await setDoc(recentRef, {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        profilePhoto: user.profilePhoto,
        timestamp: serverTimestamp()
      });
      
      // Refresh recent searches
      await loadRecentSearches();
    } catch (error) {
      console.error('Error adding to recent searches:', error);
    }
  };

  const loadRecentSearches = async () => {
    try {
      const recentRef = collection(db, 'users', auth.currentUser.uid, 'recentSearches');
      const q = firestoreQuery(
        recentRef, 
        orderBy('timestamp', 'desc'), 
        limit(10)
      );
      
      const snapshot = await getDocs(q);
      const searches = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        timestamp: doc.data().timestamp?.toDate()
      }));
      
      setRecentSearches(searches);
    } catch (error) {
      console.error('Error loading recent searches:', error);
    }
  };

  const handleUserSelect = async (user) => {
    try {
      // Add to recent searches
      await addToRecentSearches(user);
      
      // Check if chat exists
      const existingChat = chats.find(chat => 
        chat.participants.length === 2 && 
        chat.participants.some(p => p.id === user.id)
      );

      if (existingChat) {
        navigation.navigate('ChatRoom', {
          chatId: existingChat.id,
          chatName: user.username,
        });
      } else {
        // Create new chat
        const chatRef = await createNewChat([user]);
        navigation.navigate('ChatRoom', {
          chatId: chatRef.id,
          chatName: user.username,
        });
      }
      
      setSearchModalVisible(false);
    } catch (error) {
      console.error('Error selecting user:', error);
      Alert.alert('Error', 'Failed to start chat');
    }
  };

  const handleCloseSearchModal = useCallback(() => {
    console.log('Closing search modal');
    setSearchModalVisible(false);
    setSearchQuery('');
    setSearchResults([]);
  }, []);

  return (
    <View style={styles.container}>
      {/* Single Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.navigate('MainTabs')}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Messages</Text>
        <TouchableOpacity onPress={() => setModalVisible(true)}>
          <Ionicons name="create" size={24} color="white" />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <TouchableOpacity 
        style={styles.searchBar}
        onPress={() => setSearchModalVisible(true)}
      >
        <View style={styles.searchBarContent}>
          <Ionicons name="search" size={16} color="#666" />
          <Text style={styles.searchPlaceholder}>Search</Text>
        </View>
      </TouchableOpacity>

      {/* Chat List */}
      {loading ? (
        <ActivityIndicator size="large" color="#0000ff" />
      ) : (
        <FlatList
          data={chats}
          renderItem={renderChatItem}
          keyExtractor={item => item.id}
          style={styles.chatList}
        />
      )}

      {/* New Chat Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="arrow-back" size={24} color="white" />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>New Message</Text>
              <TouchableOpacity 
                onPress={createNewChat}
                disabled={selectedUsers.length === 0}
              >
                <Text style={[
                  styles.nextButtonText, 
                  selectedUsers.length === 0 && styles.disabledButton
                ]}>
                  Next
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.searchContainer}>
              <Text style={styles.toText}>To:</Text>
              <View style={styles.selectedUsersContainer}>
                {selectedUsers.map(user => (
                  <View key={user.id} style={styles.selectedUserChip}>
                    <Image source={{ uri: user.profilePhoto }} style={styles.smallAvatar} />
                    <Text style={styles.selectedUserName}>{user.username}</Text>
                    <TouchableOpacity onPress={() => toggleUserSelection(user)}>
                      <Ionicons name="close" size={16} color="white" />
                    </TouchableOpacity>
                  </View>
                ))}
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search..."
                  placeholderTextColor="#666"
                  onChangeText={handleSearch}
                  autoCapitalize="none"
                />
              </View>
            </View>

            {loading ? (
              <ActivityIndicator size="large" color="#0095f6" style={styles.loader} />
            ) : (
              <FlatList
                data={searchResults}
                keyExtractor={item => item.id}
                renderItem={({ item }) => (
                  <TouchableOpacity 
                    style={styles.searchResultItem}
                    onPress={() => toggleUserSelection(item)}
                  >
                    <Image source={{ uri: item.profilePhoto }} style={styles.avatar} />
                    <View style={styles.userInfo}>
                      <Text style={styles.username}>{item.username}</Text>
                      <Text style={styles.fullName}>{item.fullName}</Text>
                    </View>
                    {selectedUsers.some(u => u.id === item.id) && (
                      <Ionicons name="check" size={20} color="#0095f6" />
                    )}
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* Search Modal */}
      <SearchModal
        visible={searchModalVisible}
        onClose={handleCloseSearchModal}
        recentSearches={recentSearches}
        searchResults={searchResults}
        loading={loading}
        handleSearch={handleSearch}
        onUserSelect={handleUserSelect}
      />
    </View>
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
    justifyContent: 'space-between',
    padding: 15,
    paddingTop: 50,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    backgroundColor: '#0d0d0d',
  },
  headerTitle: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  },
  chatList: {
    flex: 1,
  },
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 15,
  },
  chatInfo: {
    flex: 1,
  },
  chatName: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  lastMessage: {
    color: '#666',
    fontSize: 14,
  },
  timeStamp: {
    color: '#666',
    fontSize: 12,
  },
  // Add more styles as needed

  modalContainer: {
    flex: 1,
    backgroundColor: '#0d0d0d',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  modalTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  nextButton: {
    padding: 8,
    borderRadius: 5,
    backgroundColor: '#0095f6',
  },
  disabledButton: {
    opacity: 0.5,
  },
  nextButtonText: {
    color: 'white',
    fontWeight: 'bold',
  },
  searchContainer: {
    padding: 15,
  },
  toText: {
    color: 'white',
    fontSize: 16,
    marginBottom: 10,
  },
  selectedUsersContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  selectedUserChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#333',
    borderRadius: 20,
    padding: 5,
    marginRight: 10,
  },
  smallAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: 5,
  },
  selectedUserName: {
    color: 'white',
    marginRight: 5,
  },
  searchInput: {
    flex: 1,
    color: 'white',
    fontSize: 16,
    minWidth: 100,
  },
  modalSearchInput: {
    flex: 1,
    color: 'white',
    fontSize: 16,
    marginLeft: 15,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  userInfo: {
    flex: 1,
    marginLeft: 15,
  },
  username: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  fullName: {
    color: '#666',
    fontSize: 14,
  },
  sectionTitle: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    padding: 15,
  },
  recentSearchItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  timestamp: {
    color: '#666',
    fontSize: 12,
  },
  searchModalContainer: {
    flex: 1,
    backgroundColor: '#0d0d0d',
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    padding: 10,
    marginRight: 5,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#262626',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 36,
  },
  searchModalInput: {
    flex: 1,
    color: 'white',
    fontSize: 16,
    marginLeft: 8,
    padding: 0,
  },
  searchIcon: {
    marginRight: 5,
  },
  recentsContainer: {
    flex: 1,
    padding: 15,
  },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  recentAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  recentInfo: {
    marginLeft: 15,
  },
  recentUsername: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  recentName: {
    color: '#666',
    fontSize: 14,
  },
  loader: {
    marginTop: 20,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 0.5,
    borderBottomColor: '#333',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  userInfo: {
    marginLeft: 15,
  },
  username: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  fullName: {
    color: '#666',
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)', // Semi-transparent background
  },
  modalContent: {
    flex: 1,
    backgroundColor: '#000',
    borderTopLeftRadius: 15,
    borderTopRightRadius: 15,
    marginTop: 50, // Space from top
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  modalTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  nextButtonText: {
    color: '#0095f6',
    fontWeight: 'bold',
    fontSize: 16,
  },
  disabledButton: {
    opacity: 0.5,
  },
  searchContainer: {
    padding: 15,
  },
  toText: {
    color: 'white',
    fontSize: 16,
    marginBottom: 10,
  },
  selectedUsersContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  selectedUserChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#333',
    borderRadius: 20,
    padding: 5,
    margin: 5,
  },
  searchInput: {
    flex: 1,
    color: 'white',
    fontSize: 16,
    padding: 10,
    minWidth: 100,
  },
  loader: {
    marginTop: 20,
  },
  searchBar: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  searchBarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#262626',
    padding: 8,
    borderRadius: 10,
    height: 36,
  },
  searchPlaceholder: {
    color: '#666',
    marginLeft: 10,
    fontSize: 16,
  },
});

const formatTimestamp = (timestamp) => {
  if (!timestamp) return '';
  const date = timestamp.toDate();
  const now = new Date();
  const diff = now - date;
  
  if (diff < 86400000) { // Less than 24 hours
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } else if (diff < 604800000) { // Less than 7 days
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()];
  } else {
    return date.toLocaleDateString();
  }
};
