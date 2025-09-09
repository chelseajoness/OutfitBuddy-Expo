import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  SafeAreaView,
  ScrollView,
  TextInput,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Ionicons, Feather, AntDesign } from '@expo/vector-icons';
//import { TICKETMASTER_API_KEY } from '@env';
// import Slider from '@react-native-community/slider';

const TICKETMASTER_API_KEY = 'f0GvvuYFGqawykUKBMagTvW3ZTmW1EiE';

const AllEventsScreen = ({ route, navigation }) => {
  const { events: initialEvents, title, section } = route.params;
  const [events, setEvents] = useState(initialEvents);
  const [filteredEvents, setFilteredEvents] = useState(initialEvents);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    location: '',
    radius: 50,
    eventType: 'All Types',
    genre: 'All Genres',
    priceRange: 'All Prices'
  });

  // Filter options
  const eventTypes = [
    'All Types',
    'Concert',
    'Festival',
    'Show'
  ];

  const priceRanges = [
    'All Prices',
    '$0-50',
    '$51-100',
    '$101-200',
    '$200+'
  ];

  // Get unique locations from events
  const locations = ['All Locations', ...new Set(events.map(event => 
    `${event.city}, ${event.state}`
  ))].sort();

  // Get unique genres from events
  const genres = ['All Genres', ...new Set(events.map(event => event.genre))].sort();

  // Function to calculate distance between two points
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 3958.8; // Earth's radius in miles
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c; // Distance in miles
  };

  const applyFilters = () => {
    try {
      let filtered = [...events];
      console.log('Initial events count:', filtered.length);

      // Apply search query
      if (searchQuery.trim()) {
        filtered = filtered.filter(event => {
          const searchLower = searchQuery.toLowerCase();
          return (
            event.title.toLowerCase().includes(searchLower) ||
            event.venue.toLowerCase().includes(searchLower) ||
            `${event.city}, ${event.state}`.toLowerCase().includes(searchLower)
          );
        });
        console.log('After search filter:', filtered.length);
      }

      // Apply location filter
      if (filters.location.trim()) {
        filtered = filtered.filter(event => {
          const eventLocation = `${event.city}, ${event.state}`.toLowerCase();
          const searchLocation = filters.location.toLowerCase();
          return eventLocation.includes(searchLocation);
        });
        console.log('After location filter:', filtered.length);
      }

      // Apply event type filter
      if (filters.eventType !== 'All Types') {
        filtered = filtered.filter(event => event.type === filters.eventType);
        console.log('After type filter:', filtered.length);
      }

      // Apply price range filter
      if (filters.priceRange !== 'All Prices') {
        filtered = filtered.filter(event => {
          if (!event.price) return false;
          const priceMatch = event.price.match(/\$(\d+)/);
          if (!priceMatch) return false;
          const price = parseInt(priceMatch[1]);
          
          switch (filters.priceRange) {
            case '$0-50': return price <= 50;
            case '$51-100': return price > 50 && price <= 100;
            case '$101-200': return price > 100 && price <= 200;
            case '$200+': return price > 200;
            default: return true;
          }
        });
        console.log('After price filter:', filtered.length);
      }

      setFilteredEvents(filtered);
      setShowFilters(false);
    } catch (error) {
      console.error('Error applying filters:', error);
      setFilteredEvents(events);
    }
  };

  const resetFilters = () => {
    setFilters({
      location: 'All Locations',
      eventType: 'All Types',
      genre: 'All Genres',
      priceRange: 'All Prices'
    });
    setSearchQuery('');
    setFilteredEvents(events);
  };

  // Add this to help debug
  useEffect(() => {
    console.log('Current filters:', filters);
    console.log('Number of filtered events:', filteredEvents.length);
  }, [filters, filteredEvents]);

  const renderEvent = ({ item }) => (
    <TouchableOpacity 
      style={styles.eventCard}
      onPress={() => navigation.navigate('EventDetails', {
        eventId: item.id,
        isTicketmasterEvent: true,
        event: item
      })}
    >
      <Image source={{ uri: item.imageUrl }} style={styles.eventImage} />
      <View style={styles.eventInfo}>
        <Text style={styles.eventTitle}>{item.title}</Text>
        <Text style={styles.eventDate}>{item.date}</Text>
        <Text style={styles.eventLocation}>{`${item.venue} • ${item.city}, ${item.state}`}</Text>
        <Text style={styles.eventPrice}>{item.price}</Text>
      </View>
    </TouchableOpacity>
  );

  // Add this function to fetch a month of events
  const fetchMonthEvents = async () => {
    try {
      setLoading(true);
      // Get current date and date one month from now
      const startDateTime = new Date().toISOString().split('T')[0] + 'T00:00:00Z';
      const endDateTime = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] + 'T23:59:59Z';
      
      let allEvents = [];
      let page = 0;
      let hasMoreEvents = true;

      while (hasMoreEvents && page < 5) { // Fetch up to 500 events (5 pages of 100)
        const response = await fetch(
          `https://app.ticketmaster.com/discovery/v2/events.json?` +
          `countryCode=US&` +
          `classificationName=music,festival,concert&` +
          `size=100&` +
          `page=${page}&` +
          `sort=date,asc&` +
          `startDateTime=${startDateTime}&` +
          `endDateTime=${endDateTime}&` +
          `apikey=${TICKETMASTER_API_KEY}`
        );

        const data = await response.json();
        
        if (data._embedded && data._embedded.events) {
          const formattedEvents = data._embedded.events.map(event => {
            try {
            // Safely extract classification information with null checks
            const classification = event.classifications?.[0];
            let eventType = 'Show'; // Default type
            
            if (classification?.segment?.name === 'Music') {
              eventType = 'Concert';
            }
            if (event.name.toLowerCase().includes('festival')) {
              eventType = 'Festival';
            } else if (classification?.segment?.name === 'Arts & Theatre') {
              eventType = 'Show';
            }

            const genre = classification?.genre?.name || 'Other';
            const subGenre = classification?.subGenre?.name;

            // Safely extract venue information with null checks
            const venue = event._embedded?.venues?.[0];
            const venueName = venue?.name || 'Venue TBA';
            const cityName = venue?.city?.name || 'City TBA';
            const stateCode = venue?.state?.stateCode || 'State TBA';
            const latitude = venue?.location?.latitude ? parseFloat(venue.location.latitude) : null;
            const longitude = venue?.location?.longitude ? parseFloat(venue.location.longitude) : null;

            return {
              id: event.id,
              title: event.name,
              venue: venueName,
              city: cityName,
              state: stateCode,
              type: eventType,
              genre: genre,
              subGenre: subGenre || genre,
              price: event.priceRanges?.[0] 
                ? `$${Math.floor(event.priceRanges[0].min)} - $${Math.ceil(event.priceRanges[0].max)}` 
                : 'Price TBA',
              date: event.dates?.start?.dateTime 
                ? new Date(event.dates.start.dateTime).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                  })
                : 'Date TBA',
              imageUrl: event.images?.[0]?.url || 'https://via.placeholder.com/300x200?text=No+Image',
              ticketUrl: event.url,
              latitude: latitude,
              longitude: longitude,
            };
            } catch (eventError) {
              console.error('Error processing event:', eventError, event);
              // Return a fallback event object
              return {
                id: event.id || 'unknown',
                title: event.name || 'Event TBA',
                venue: 'Venue TBA',
                city: 'City TBA',
                state: 'State TBA',
                type: 'Show',
                genre: 'Other',
                subGenre: 'Other',
                price: 'Price TBA',
                date: 'Date TBA',
                imageUrl: 'https://via.placeholder.com/300x200?text=No+Image',
                ticketUrl: event.url || '',
                latitude: null,
                longitude: null,
              };
            }
          }).filter(event => event !== null); // Filter out any null events
          
          allEvents = [...allEvents, ...formattedEvents];
          hasMoreEvents = data.page.totalPages > page + 1;
          page++;
        } else {
          hasMoreEvents = false;
        }
      }

      setEvents(allEvents);
      setFilteredEvents(allEvents);
    } catch (error) {
      console.error('Error fetching month events:', error);
    } finally {
      setLoading(false);
    }
  };

  // Add useEffect to fetch events when screen loads
  useEffect(() => {
    if (section === 'majorEvents') {
      fetchMonthEvents();
    }
  }, [section]);

  // Add loading indicator
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{title}</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#8B4513" />
          <Text style={styles.loadingText}>Loading events...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const renderFilterModal = () => (
    <Modal
      visible={showFilters}
      animationType="slide"
      transparent={true}
    >
      <View style={styles.modalContainer}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Filters</Text>
            <TouchableOpacity onPress={() => setShowFilters(false)}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          <ScrollView>
            {/* Location Input */}
            <Text style={styles.filterLabel}>Location (City, State)</Text>
            <TextInput
              style={styles.filterInput}
              placeholder="Enter location..."
              placeholderTextColor="#999"
              value={filters.location}
              onChangeText={(text) => setFilters({...filters, location: text})}
            />

            {/* Radius Slider */}
            {filters.location && (
              <>
                <Text style={styles.filterLabel}>
                  Radius: {filters.radius} miles
                </Text>
                <View
                  style={styles.slider}
                >
                  <View
                    style={[
                      styles.sliderTrack,
                      { width: `${(filters.radius / 200) * 100}%` }
                    ]}
                  />
                  <View
                    style={[
                      styles.sliderThumb,
                      { left: `${(filters.radius / 200) * 100}%` }
                    ]}
                  />
                </View>
              </>
            )}

            {/* Event Type Filter */}
            <Text style={styles.filterLabel}>Event Type</Text>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              style={styles.filterScrollView}
            >
              {eventTypes.map((type) => (
                <TouchableOpacity
                  key={type}
                  style={[
                    styles.filterChip,
                    filters.eventType === type && styles.activeFilterChip
                  ]}
                  onPress={() => setFilters({...filters, eventType: type})}
                >
                  <Text style={[
                    styles.filterChipText,
                    filters.eventType === type && styles.activeFilterChipText
                  ]}>
                    {type}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Price Range Filter */}
            <Text style={styles.filterLabel}>Price Range</Text>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              style={styles.filterScrollView}
            >
              {priceRanges.map((range) => (
                <TouchableOpacity
                  key={range}
                  style={[
                    styles.filterChip,
                    filters.priceRange === range && styles.activeFilterChip
                  ]}
                  onPress={() => setFilters({...filters, priceRange: range})}
                >
                  <Text style={[
                    styles.filterChipText,
                    filters.priceRange === range && styles.activeFilterChipText
                  ]}>
                    {range}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Apply/Reset Buttons */}
            <View style={styles.filterActions}>
              <TouchableOpacity 
                style={styles.resetButton}
                onPress={() => {
                  setFilters({
                    location: '',
                    radius: 50,
                    eventType: 'All Types',
                    genre: 'All Genres',
                    priceRange: 'All Prices'
                  });
                }}
              >
                <Text style={styles.resetButtonText}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.applyButton}
                onPress={applyFilters}
              >
                <Text style={styles.applyButtonText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  // Add this function to handle search
  const handleSearch = (text) => {
    setSearchQuery(text);
    
    if (!text.trim()) {
      // If search is empty, show all events
      setFilteredEvents(events);
      return;
    }

    const searchLower = text.toLowerCase();
    const filtered = events.filter(event => 
      event.title.toLowerCase().includes(searchLower) ||
      event.venue.toLowerCase().includes(searchLower) ||
      event.city.toLowerCase().includes(searchLower) ||
      event.state.toLowerCase().includes(searchLower)
    );
    
    setFilteredEvents(filtered);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{title}</Text>
        <TouchableOpacity 
          style={styles.filterButton}
          onPress={() => setShowFilters(true)}
        >
          <Feather name="filter" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Search bar without filter icon */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <AntDesign name="search1" size={20} color="#999" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search events..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={handleSearch}
          />
        </View>
      </View>

      <FlatList
        data={filteredEvents}
        renderItem={renderEvent}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.eventsList}
      />

      {renderFilterModal()}
    </SafeAreaView>
  );
};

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
    borderBottomWidth: 0.5,
    borderBottomColor: '#333',
  },
  backButton: {
    padding: 5,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  searchContainer: {
    padding: 15,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 25,
    paddingHorizontal: 15,
    height: 40,
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    marginLeft: 10,
    fontSize: 16,
  },
  filterButton: {
    padding: 5,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  filterLabel: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 15,
    marginBottom: 10,
  },
  filterChip: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#333',
    marginRight: 8,
    marginBottom: 8,
  },
  activeFilterChip: {
    backgroundColor: '#8B4513',
  },
  filterChipText: {
    color: '#fff',
    fontSize: 14,
  },
  activeFilterChipText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  filterActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    paddingHorizontal: 15,
  },
  resetButton: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#333',
  },
  applyButton: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#8B4513',
  },
  resetButtonText: {
    color: '#fff',
    fontSize: 16,
  },
  applyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  eventsList: {
    padding: 15,
  },
  eventCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 15,
    marginBottom: 15,
    overflow: 'hidden',
  },
  eventImage: {
    width: '100%',
    height: 200,
  },
  eventInfo: {
    padding: 15,
  },
  eventTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  eventDate: {
    color: '#999',
    fontSize: 14,
    marginBottom: 5,
  },
  eventLocation: {
    color: '#999',
    fontSize: 14,
    marginBottom: 5,
  },
  eventPrice: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    marginTop: 10,
    fontSize: 16,
  },
  slider: {
    width: '100%',
    height: 10, // Adjust height as needed
    backgroundColor: '#666',
    borderRadius: 5,
    marginBottom: 20,
    position: 'relative',
  },
  sliderTrack: {
    height: '100%',
    backgroundColor: '#8B4513',
    borderRadius: 5,
  },
  sliderThumb: {
    width: 20,
    height: 20,
    backgroundColor: '#8B4513',
    borderRadius: 10,
    position: 'absolute',
    top: '50%',
    transform: [{ translateY: -10 }],
  },
  filterInput: {
    backgroundColor: '#333',
    color: '#fff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 15,
    fontSize: 16,
  },
});

export default AllEventsScreen;