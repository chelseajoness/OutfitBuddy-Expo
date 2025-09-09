import React, { useState, useEffect } from 'react';
import { 
  View, 
  ScrollView,
  StyleSheet, 
  ActivityIndicator, 
  TouchableOpacity, 
  TextInput, 
  SafeAreaView, 
  Text,
  FlatList,
  Image,
} from 'react-native';
import { collection, query, orderBy, onSnapshot, where, getDocs } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { AntDesign, Feather, Ionicons } from '@expo/vector-icons';
import EventItem from '../components/EventItem';
import { useNavigation } from '@react-navigation/native';

// Ticketmaster API Key
const TICKETMASTER_API_KEY = 'f0GvvuYFGqawykUKBMagTvW3ZTmW1EiE';

// Import team logos
import alabama from '../assets/teamLogos/alabama.png';
import arizona from '../assets/teamLogos/arizona.png';
import arizonastate from '../assets/teamLogos/arizonastate.png';
import arkansas from '../assets/teamLogos/arkansas.png';
import auburn from '../assets/teamLogos/auburn.png';
import baylor from '../assets/teamLogos/baylor.png';
import bostoncollege from '../assets/teamLogos/bostoncollege.png';
import byu from '../assets/teamLogos/byu.png';
import california from '../assets/teamLogos/california.png';
import cincinnati from '../assets/teamLogos/cincinnati.png';
import clemson from '../assets/teamLogos/clemson.png';
import colorado from '../assets/teamLogos/colorado.png';
import duke from '../assets/teamLogos/duke.png';
import florida from '../assets/teamLogos/florida.png';
import floridastate from '../assets/teamLogos/floridastate.png';
import georgia from '../assets/teamLogos/georgia.png';
import georgiatech from '../assets/teamLogos/georgiatech.png';
import houston from '../assets/teamLogos/houston.png';
import illinois from '../assets/teamLogos/illinois fighting.png';
import indiana from '../assets/teamLogos/indiana.png';
import iowa from '../assets/teamLogos/iowa.png';
import iowastate from '../assets/teamLogos/iowastate.png';
import kansas from '../assets/teamLogos/kansas.png';
import kansasstate from '../assets/teamLogos/kansasstate.png';
import kentucky from '../assets/teamLogos/kentucky.png';
import louisville from '../assets/teamLogos/louisville.png';
import lsu from '../assets/teamLogos/lsu.png';
import maryland from '../assets/teamLogos/maryland.png';
import miamihurricanes from '../assets/teamLogos/miamihurricanes.png';
import michigan from '../assets/teamLogos/michigan.png';
import michiganstate from '../assets/teamLogos/michigan state.png';
import minnesota from '../assets/teamLogos/minnesota golden.png';
import missouri from '../assets/teamLogos/missouri.png';
import mississippistate from '../assets/teamLogos/ms state.png';
import ncstate from '../assets/teamLogos/ncstate.png';
import nebraska from '../assets/teamLogos/nebraska.png';
import northcarolina from '../assets/teamLogos/northcarolina.png';
import northwestern from '../assets/teamLogos/northwestern.png';
import ohio from '../assets/teamLogos/ohio.png';
import oklahomastate from '../assets/teamLogos/oklahomastate.png';
import olemiss from '../assets/teamLogos/ole miss.png';
import oregon from '../assets/teamLogos/oregon.png';
import oregonstate from '../assets/teamLogos/oregonstate.png';
import penn from '../assets/teamLogos/pen.png';
import pitt from '../assets/teamLogos/pitt.png';
import purdue from '../assets/teamLogos/purdue.png';
import rutgers from '../assets/teamLogos/rutgers.png';
import southcarolina from '../assets/teamLogos/south carolina.png';
import stanford from '../assets/teamLogos/stanford.png';
import syracuse from '../assets/teamLogos/syracuse.png';
import tcu from '../assets/teamLogos/tcu.png';
import tennessee from '../assets/teamLogos/tennessee.png';
import texasam from '../assets/teamLogos/texas am.png';
import texaslonghorns from '../assets/teamLogos/texaslonghorns.png';
import texastech from '../assets/teamLogos/texastech.png';
import ucf from '../assets/teamLogos/ucf.png';
import ucla from '../assets/teamLogos/ucla.png';
import usc from '../assets/teamLogos/usc.png';
import utah from '../assets/teamLogos/utah.png';
import vanderbilt from '../assets/teamLogos/vanderbilt.png';
import virginia from '../assets/teamLogos/virginia.png';
import virginiatech from '../assets/teamLogos/virginiatech.png';
import wakeforest from '../assets/teamLogos/wakeforest.png';
import washington from '../assets/teamLogos/washington.png';
import washingtonstate from '../assets/teamLogos/washingtonstate.png';
import westvirginia from '../assets/teamLogos/westvirginia.png';
import wisconsin from '../assets/teamLogos/wisconsin.png';

// Sun Belt Conference team logos
import appstate from '../assets/teamLogos/appstate.png';
import arkansasstate from '../assets/teamLogos/arkansasstate.png';
import coastalcarolina from '../assets/teamLogos/coastalcarolina.png';
import georgiasouthern from '../assets/teamLogos/georgiasouthern.png';
import georgiastate from '../assets/teamLogos/georgiastate.png';
import jmu from '../assets/teamLogos/jmu.png';
import rajuncajuns from '../assets/teamLogos/rajuncajuns.png';
import ulm from '../assets/teamLogos/ulm.png';
import marshall from '../assets/teamLogos/marshall.png';
import odu from '../assets/teamLogos/odu.png';
import southalabama from '../assets/teamLogos/south alabama.png';
import usm from '../assets/teamLogos/usm.png';
import texasstate from '../assets/teamLogos/texasstate.png';
import troy from '../assets/teamLogos/troy.png';

// Import event photos
import coachellaPhoto from '../assets/beach photo.avif';
import concertPhoto from '../assets/instagramphoto.jpg';
import sportsPhoto from '../assets/anna-pelzer-image.jpg';

// Team logo mapping
const teamLogos = {
  alabama, arizona, arizonastate, arkansas, auburn, baylor, bostoncollege, byu,
  california, cincinnati, clemson, colorado, duke, florida, floridastate, georgia,
  georgiatech, houston, illinois, indiana, iowa, iowastate, kansas, kansasstate,
  kentucky, louisville, lsu, maryland, miamihurricanes, michigan, michiganstate,
  minnesota, missouri, mississippistate, ncstate, nebraska, northcarolina, northwestern,
  ohio, oklahomastate, olemiss, oregon, oregonstate, penn, pitt, purdue, rutgers,
  southcarolina, stanford, syracuse, tcu, tennessee, texasam, texaslonghorns,
  texastech, ucf, ucla, usc, utah, vanderbilt, virginia, virginiatech, wakeforest,
  washington, washingtonstate, westvirginia, wisconsin,
  // Sun Belt Conference teams
  appstate, arkansasstate, coastalcarolina, georgiasouthern, georgiastate,
  jmu, rajuncajuns, ulm, marshall, odu, southalabama,
  usm, texasstate, troy
};

// Major events will be fetched from Ticketmaster

// Add these category definitions at the top of your component
const occasionCategories = [
  {
    season: 'Spring',
    categories: [
      { id: 'spring-wedding-formal', title: 'Formal', type: 'Spring Wedding' },
      { id: 'spring-wedding-semi', title: 'Semi-Formal', type: 'Spring Wedding' },
      { id: 'spring-casual', title: 'Casual', type: 'Spring Casual' },
      { id: 'spring-cocktail', title: 'Cocktail', type: 'Spring Cocktail' },
    ]
  },
  {
    season: 'Summer',
    categories: [
      { id: 'summer-wedding-formal', title: 'Formal', type: 'Summer Wedding' },
      { id: 'summer-wedding-semi', title: 'Semi-Formal', type: 'Summer Wedding' },
      { id: 'summer-casual', title: 'Casual', type: 'Summer Casual' },
      { id: 'summer-beach', title: 'Beach', type: 'Summer Beach' },
    ]
  },
  {
    season: 'Fall',
    categories: [
      { id: 'fall-wedding-formal', title: 'Formal', type: 'Fall Wedding' },
      { id: 'fall-wedding-semi', title: 'Semi-Formal', type: 'Fall Wedding' },
      { id: 'fall-casual', title: 'Casual', type: 'Fall Casual' },
      { id: 'fall-cocktail', title: 'Cocktail', type: 'Fall Cocktail' },
    ]
  },
  {
    season: 'Winter',
    categories: [
      { id: 'winter-wedding-formal', title: 'Formal', type: 'Winter Wedding' },
      { id: 'winter-wedding-semi', title: 'Semi-Formal', type: 'Winter Wedding' },
      { id: 'winter-casual', title: 'Casual', type: 'Winter Casual' },
      { id: 'winter-cocktail', title: 'Cocktail', type: 'Winter Cocktail' },
    ]
  }
];

// Add this new category definition after occasionCategories
const collegeFootballConferences = [
  {
    conference: 'SEC',
    teams: [
      { id: 'alabama', title: 'Alabama', type: 'Crimson Tide' },
      { id: 'arkansas', title: 'Arkansas', type: 'Razorbacks' },
      { id: 'auburn', title: 'Auburn', type: 'Tigers' },
      { id: 'florida', title: 'Florida', type: 'Gators' },
      { id: 'georgia', title: 'Georgia', type: 'Bulldogs' },
      { id: 'kentucky', title: 'Kentucky', type: 'Wildcats' },
      { id: 'lsu', title: 'LSU', type: 'Tigers' },
      { id: 'olemiss', title: 'Ole Miss', type: 'Rebels' },
      { id: 'mississippistate', title: 'Mississippi State', type: 'Bulldogs' },
      { id: 'missouri', title: 'Missouri', type: 'Tigers' },
      { id: 'southcarolina', title: 'South Carolina', type: 'Gamecocks' },
      { id: 'tennessee', title: 'Tennessee', type: 'Volunteers' },
      { id: 'texasam', title: 'Texas A&M', type: 'Aggies' },
      { id: 'vanderbilt', title: 'Vanderbilt', type: 'Commodores' }
    ]
  },
  {
    conference: 'Big Ten',
    teams: [
      { id: 'illinois', title: 'Illinois', type: 'Fighting Illini' },
      { id: 'indiana', title: 'Indiana', type: 'Hoosiers' },
      { id: 'iowa', title: 'Iowa', type: 'Hawkeyes' },
      { id: 'maryland', title: 'Maryland', type: 'Terrapins' },
      { id: 'michigan', title: 'Michigan', type: 'Wolverines' },
      { id: 'michiganstate', title: 'Michigan State', type: 'Spartans' },
      { id: 'minnesota', title: 'Minnesota', type: 'Golden Gophers' },
      { id: 'nebraska', title: 'Nebraska', type: 'Cornhuskers' },
      { id: 'northwestern', title: 'Northwestern', type: 'Wildcats' },
      { id: 'ohio', title: 'Ohio State', type: 'Buckeyes' },
      { id: 'penn', title: 'Penn State', type: 'Nittany Lions' },
      { id: 'purdue', title: 'Purdue', type: 'Boilermakers' },
      { id: 'rutgers', title: 'Rutgers', type: 'Scarlet Knights' },
      { id: 'wisconsin', title: 'Wisconsin', type: 'Badgers' }
    ]
  },
  {
    conference: 'Big 12',
    teams: [
      { id: 'baylor', title: 'Baylor', type: 'Bears' },
      { id: 'byu', title: 'BYU', type: 'Cougars' },
      { id: 'cincinnati', title: 'Cincinnati', type: 'Bearcats' },
      { id: 'houston', title: 'Houston', type: 'Cougars' },
      { id: 'iowastate', title: 'Iowa State', type: 'Cyclones' },
      { id: 'kansas', title: 'Kansas', type: 'Jayhawks' },
      { id: 'kansasstate', title: 'Kansas State', type: 'Wildcats' },
      { id: 'oklahoma', title: 'Oklahoma', type: 'Sooners' },
      { id: 'oklahoma-state', title: 'Oklahoma State', type: 'Cowboys' },
      { id: 'tcu', title: 'TCU', type: 'Horned Frogs' },
      { id: 'texaslonghorns', title: 'Texas', type: 'Longhorns' },
      { id: 'texastech', title: 'Texas Tech', type: 'Red Raiders' },
      { id: 'ucf', title: 'UCF', type: 'Knights' },
      { id: 'westvirginia', title: 'West Virginia', type: 'Mountaineers' }
    ]
  },
  {
    conference: 'ACC',
    teams: [
      { id: 'bostoncollege', title: 'Boston College', type: 'Eagles' },
      { id: 'clemson', title: 'Clemson', type: 'Tigers' },
      { id: 'duke', title: 'Duke', type: 'Blue Devils' },
      { id: 'floridastate', title: 'Florida State', type: 'Seminoles' },
      { id: 'georgiatech', title: 'Georgia Tech', type: 'Yellow Jackets' },
      { id: 'louisville', title: 'Louisville', type: 'Cardinals' },
      { id: 'miamihurricanes', title: 'Miami', type: 'Hurricanes' },
      { id: 'ncstate', title: 'NC State', type: 'Wolfpack' },
      { id: 'northcarolina', title: 'North Carolina', type: 'Tar Heels' },
      { id: 'pitt', title: 'Pitt', type: 'Panthers' },
      { id: 'syracuse', title: 'Syracuse', type: 'Orange' },
      { id: 'virginia', title: 'Virginia', type: 'Cavaliers' },
      { id: 'virginiatech', title: 'Virginia Tech', type: 'Hokies' },
      { id: 'wakeforest', title: 'Wake Forest', type: 'Demon Deacons' }
    ]
  },
  {
    conference: 'Pac-12',
    teams: [
      { id: 'arizona', title: 'Arizona', type: 'Wildcats' },
      { id: 'arizonastate', title: 'Arizona State', type: 'Sun Devils' },
      { id: 'california', title: 'California', type: 'Golden Bears' },
      { id: 'colorado', title: 'Colorado', type: 'Buffaloes' },
      { id: 'oregon', title: 'Oregon', type: 'Ducks' },
      { id: 'oregonstate', title: 'Oregon State', type: 'Beavers' },
      { id: 'stanford', title: 'Stanford', type: 'Cardinal' },
      { id: 'ucla', title: 'UCLA', type: 'Bruins' },
      { id: 'usc', title: 'USC', type: 'Trojans' },
      { id: 'utah', title: 'Utah', type: 'Utes' },
      { id: 'washington', title: 'Washington', type: 'Huskies' },
      { id: 'washingtonstate', title: 'Washington State', type: 'Cougars' }
    ]
  },
  {
    conference: 'Sun Belt',
    teams: [
      { id: 'appstate', title: 'Appalachian State', type: 'Mountaineers' },
      { id: 'arkansasstate', title: 'Arkansas State', type: 'Red Wolves' },
      { id: 'coastalcarolina', title: 'Coastal Carolina', type: 'Chanticleers' },
      { id: 'georgiasouthern', title: 'Georgia Southern', type: 'Eagles' },
      { id: 'georgiastate', title: 'Georgia State', type: 'Panthers' },
      { id: 'jmu', title: 'James Madison', type: 'Dukes' },
      { id: 'rajuncajuns', title: 'Louisiana', type: 'Ragin\' Cajuns' },
      { id: 'ulm', title: 'Louisiana-Monroe', type: 'Warhawks' },
      { id: 'marshall', title: 'Marshall', type: 'Thundering Herd' },
      { id: 'odu', title: 'Old Dominion', type: 'Monarchs' },
      { id: 'south alabama', title: 'South Alabama', type: 'Jaguars' },
      { id: 'usm', title: 'Southern Miss', type: 'Golden Eagles' },
      { id: 'texasstate', title: 'Texas State', type: 'Bobcats' },
      { id: 'troy', title: 'Troy', type: 'Trojans' }
    ]
  }
];

export default function EventsScreen() {
  const navigation = useNavigation();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [majorEvents, setMajorEvents] = useState([]);
  const [majorEventsLoading, setMajorEventsLoading] = useState(true);
  const [customTeams, setCustomTeams] = useState([]);
  const [filteredMajorEvents, setFilteredMajorEvents] = useState([]);
  const [filteredOccasions, setFilteredOccasions] = useState([]);
  const [filteredTeams, setFilteredTeams] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    loadEvents();
    fetchWeekEvents(); // Fetch events for next 7 days
    loadCustomTeams(); // Load custom teams
  }, []);

  const loadEvents = async () => {
    try {
      const eventsQuery = query(
        collection(db, 'events'),
        orderBy('date', 'asc')
      );
      
      const unsubscribe = onSnapshot(eventsQuery, (snapshot) => {
        const eventsData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        setEvents(eventsData);
        setLoading(false);
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error loading events:', error);
      setLoading(false);
    }
  };

  const handleEventPress = (event) => {
    // Navigate to EventDetailsScreen with event data
    // Remove dateObject to avoid serialization issues
    const { dateObject, ...eventData } = event;
    navigation.navigate('EventDetails', { 
      event: eventData,
      eventId: event.id,
      isTicketmasterEvent: 'true' // Mark as Ticketmaster event
    });
  };

  const handleOccasionPress = (occasion) => {
    console.log('Occasion pressed:', occasion.title);
    // Navigate to OccasionPostsScreen with occasion data
    navigation.navigate('OccasionPosts', { 
      categoryId: occasion.id,
      title: occasion.title,
      type: occasion.type
    });
  };

  const handleTeamPress = (team) => {
    console.log('Team pressed:', team.title);
    // Navigate to TeamPostsScreen with team data
    navigation.navigate('TeamPosts', { 
      teamId: team.id,
      title: team.title,
      type: team.type
    });
  };

  const handleAddEvent = () => {
    navigation.navigate('AddEvent');
  };

  const loadCustomTeams = async () => {
    try {
      const teamsQuery = query(
        collection(db, 'customTeams'),
        orderBy('createdAt', 'desc')
      );
      
      const unsubscribe = onSnapshot(teamsQuery, (snapshot) => {
        const teamsData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        setCustomTeams(teamsData);
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error loading custom teams:', error);
    }
  };

  const handleAddTeam = () => {
    navigation.navigate('AddTeam');
  };

  const handleSearch = () => {
    // Search through major events, occasions, and teams
    if (!searchQuery.trim()) {
      clearSearch();
      return; // Don't search if query is empty
    }
    
    const query = searchQuery.toLowerCase().trim();
    setIsSearching(true);
    
    // Search through major events
    const filteredMajorEvents = majorEvents.filter(event => 
      event.title.toLowerCase().includes(query) ||
      event.venue.toLowerCase().includes(query) ||
      (event.city && event.city.toLowerCase().includes(query)) ||
      event.type.toLowerCase().includes(query)
    );
    
    // Search through occasions
    const filteredOccasions = occasionCategories.flatMap(season => 
      season.categories.filter(occasion => 
        occasion.title.toLowerCase().includes(query) ||
        occasion.type.toLowerCase().includes(query)
      )
    );
    
    // Search through teams
    const filteredTeams = collegeFootballConferences.flatMap(conference => 
      conference.teams.filter(team => 
        team.title.toLowerCase().includes(query) ||
        team.type.toLowerCase().includes(query)
      )
    );
    
    // Also search through custom teams
    const filteredCustomTeams = customTeams.filter(team => 
      team.title.toLowerCase().includes(query) ||
      team.type.toLowerCase().includes(query)
    );
    
    // Set filtered results
    setFilteredMajorEvents(filteredMajorEvents);
    setFilteredOccasions(filteredOccasions);
    setFilteredTeams([...filteredTeams, ...filteredCustomTeams]);
    
    console.log('Search Results:', {
      query,
      majorEvents: filteredMajorEvents.length,
      occasions: filteredOccasions.length,
      teams: filteredTeams.length + filteredCustomTeams.length
    });
  };

  const clearSearch = () => {
    setSearchQuery('');
    setFilteredMajorEvents([]);
    setFilteredOccasions([]);
    setFilteredTeams([]);
    setIsSearching(false);
  };

  // Function to fetch events for the next 7 days from Ticketmaster
  const fetchWeekEvents = async () => {
    try {
      setMajorEventsLoading(true);
      // Get current date and date 7 days from now
      const startDateTime = new Date().toISOString().split('T')[0] + 'T00:00:00Z';
      const endDateTime = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] + 'T23:59:59Z';
      
      let allEvents = [];
      let page = 0;
      let hasMoreEvents = true;

      while (hasMoreEvents && page < 2) { // Fetch up to 200 events (2 pages of 100) for 7 days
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
        
        if (data._embedded && data._embedded.events && Array.isArray(data._embedded.events)) {
          const formattedEvents = data._embedded.events
            .filter(event => event && event.name && event._embedded?.venues?.[0]) // Filter out invalid events
            .map(event => {
              try {
              let eventType = 'Concert';
              if (event.name.toLowerCase().includes('festival')) {
                eventType = 'Festival';
              } else if (event.classifications?.[0]?.segment?.name === 'Arts & Theatre') {
                eventType = 'Show';
              }

              const genre = event.classifications?.[0]?.genre?.name || 'Other';
              const subGenre = event.classifications?.[0]?.subGenre?.name;

            // Safely extract venue data with null checks
            const venue = event._embedded?.venues?.[0];
            const venueName = venue?.name || 'Venue TBA';
            const city = venue?.city?.name || 'City TBA';
            const state = venue?.state?.stateCode || 'State TBA';
            const latitude = venue?.location?.latitude ? parseFloat(venue.location.latitude) : null;
            const longitude = venue?.location?.longitude ? parseFloat(venue.location.longitude) : null;
            
            return {
              id: event.id,
              title: event.name,
              venue: venueName,
              city: city,
              state: state,
              type: eventType,
              genre: genre,
              subGenre: subGenre || genre,
              price: event.priceRanges 
                ? `$${Math.floor(event.priceRanges[0].min)} - $${Math.ceil(event.priceRanges[0].max)}` 
                : 'Price TBA',
              date: event.dates?.start?.dateTime 
                ? new Date(event.dates.start.dateTime).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                  })
                : 'Date TBA',
              dateObject: event.dates?.start?.dateTime 
                ? new Date(event.dates.start.dateTime)
                : null,
              imageUrl: event.images && event.images.length > 0 
                ? (event.images.find(img => img.ratio === '16_9')?.url || event.images[0].url)
                : 'https://via.placeholder.com/300x200?text=No+Image',
              ticketUrl: event.url,
              latitude: latitude,
              longitude: longitude,
            };
              } catch (eventError) {
                console.error('Error processing event:', eventError, event);
                return null; // Skip this event if there's an error
              }
                      })
            .filter(event => event !== null); // Remove any events that had processing errors
            
            allEvents = [...allEvents, ...formattedEvents];
          hasMoreEvents = data.page.totalPages > page + 1;
          page++;
        } else {
          hasMoreEvents = false;
        }
      }

      // Sort events by date (closest first)
      const sortedEvents = allEvents.sort((a, b) => {
        // Use the stored date objects for accurate sorting
        if (!a.dateObject && !b.dateObject) return 0;
        if (!a.dateObject) return 1; // Events without dates go to the end
        if (!b.dateObject) return -1;
        return a.dateObject - b.dateObject; // Ascending order (earliest first)
      });
      
      setMajorEvents(sortedEvents);
    } catch (error) {
      console.error('Error fetching month events:', error);
      // Fallback to some default events if API fails
      setMajorEvents([
        { id: '1', title: 'Local Concert', date: 'This Week', type: 'Concert', imageUrl: 'https://via.placeholder.com/300x200?text=Concert' },
        { id: '2', title: 'Weekend Festival', date: 'This Weekend', type: 'Festival', imageUrl: 'https://via.placeholder.com/300x200?text=Festival' },
        { id: '3', title: 'Sports Game', date: 'This Week', type: 'Sports', imageUrl: 'https://via.placeholder.com/300x200?text=Sports' },
      ]);
    } finally {
      setMajorEventsLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#BC8F8F" />
        <Text style={styles.loadingText}>Loading events...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Events</Text>
          <TouchableOpacity style={styles.addButton} onPress={handleAddEvent}>
            <Text style={styles.addButtonText}>+</Text>
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={20} color="#999" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search events, venues, or locations..."
              placeholderTextColor="#999"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={() => handleSearch()}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={clearSearch} style={styles.clearButton}>
                <Ionicons name="close-circle" size={20} color="#999" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Local Events Button */}
        <View style={styles.localEventsContainer}>
          <TouchableOpacity 
            style={styles.localEventsButton}
            onPress={() => navigation.navigate('LocalEvents')}
          >
            <Ionicons name="location" size={24} color="#fff" />
            <Text style={styles.localEventsButtonText}>Find Local Events</Text>
            <Ionicons name="chevron-forward" size={20} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Upcoming Events Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {isSearching ? 'Search Results - Events' : 'Upcoming Events'}
          </Text>
          {majorEventsLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#BC8F8F" />
              <Text style={styles.loadingText}>Loading events...</Text>
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {(isSearching ? filteredMajorEvents : majorEvents).map((event, index) => (
                <TouchableOpacity
                  key={event.id}
                  style={styles.majorEventCard}
                  onPress={() => handleEventPress(event)}
                >
                  {index === 0 && (
                    <View style={styles.nextBadge}>
                      <Text style={styles.nextBadgeText}>NEXT</Text>
                    </View>
                  )}
                  <Image 
                    source={{ uri: event.imageUrl }} 
                    style={styles.eventPhoto}
                    resizeMode="cover"
                  />
                  <View style={styles.eventInfo}>
                    <Text style={styles.eventTitle}>{event.title}</Text>
                    <View style={styles.dateContainer}>
                      <Text style={styles.eventDate}>{event.date}</Text>
                      {event.dateObject && (
                        <Text style={styles.daysAway}>
                          {Math.ceil((event.dateObject - new Date()) / (1000 * 60 * 60 * 24))} days away
                        </Text>
                      )}
                    </View>
                    <Text style={styles.eventType}>{event.type}</Text>
                    <Text style={styles.eventVenue}>{event.venue}</Text>
                    <Text style={styles.eventPrice}>{event.price}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
          
          {/* View All Events Button */}
          {!isSearching && (
            <View style={styles.viewAllContainer}>
              <TouchableOpacity 
                style={styles.viewAllButton}
                onPress={() => navigation.navigate('AllEvents', { 
                  events: majorEvents, 
                  title: 'All Events (Next 30 Days)', 
                  section: 'majorEvents' 
                })}
              >
                <Text style={styles.viewAllButtonText}>View All Events</Text>
                <Ionicons name="arrow-forward" size={16} color="#BC8F8F" />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Search Results - Occasions */}
        {isSearching && filteredOccasions.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Search Results - Occasions</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {filteredOccasions.map((occasion) => (
                <TouchableOpacity
                  key={occasion.id}
                  style={styles.occasionCard}
                  onPress={() => handleOccasionPress(occasion)}
                >
                  <Text style={styles.occasionTitle}>{occasion.title}</Text>
                  <Text style={styles.occasionType}>{occasion.type}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Search Results - Teams */}
        {isSearching && filteredTeams.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Search Results - Teams</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {filteredTeams.map((team) => (
                <TouchableOpacity
                  key={team.id}
                  style={styles.teamCard}
                  onPress={() => handleTeamPress(team)}
                >
                  <Text style={styles.teamTitle}>{team.title}</Text>
                  <Text style={styles.teamType}>{team.type}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* No Search Results */}
        {isSearching && 
         filteredMajorEvents.length === 0 && 
         filteredOccasions.length === 0 && 
         filteredTeams.length === 0 && (
          <View style={styles.section}>
            <View style={styles.noResultsContainer}>
              <Ionicons name="search" size={48} color="#666" />
              <Text style={styles.noResultsTitle}>No Results Found</Text>
              <Text style={styles.noResultsText}>
                No events, occasions, or teams found for "{searchQuery}"
              </Text>
              <TouchableOpacity style={styles.clearSearchButton} onPress={clearSearch}>
                <Text style={styles.clearSearchButtonText}>Clear Search</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Wedding Occasions Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Wedding Occasions</Text>
          {occasionCategories.map((season) => (
            <View key={season.season} style={styles.seasonContainer}>
              <Text style={styles.seasonTitle}>{season.season}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {season.categories.map((occasion) => (
                  <TouchableOpacity
                    key={occasion.id}
                    style={[
                      styles.occasionCard,
                      { 
                        borderLeftWidth: 4,
                        borderLeftColor: occasion.type.includes('Wedding') ? '#BC8F8F' : 
                                       occasion.type.includes('Beach') ? '#87CEEB' : 
                                       occasion.type.includes('Casual') ? '#98FB98' : '#DDA0DD'
                      }
                    ]}
                    onPress={() => handleOccasionPress(occasion)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.occasionTitle}>{occasion.title}</Text>
                    <Text style={styles.occasionType}>{occasion.type}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          ))}
        </View>

        {/* College Football Teams Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>College Football Teams</Text>
          {collegeFootballConferences.map((conference) => (
            <View key={conference.conference} style={styles.conferenceContainer}>
              <Text style={styles.conferenceTitle}>{conference.conference}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {conference.teams.map((team) => (
                  <TouchableOpacity
                    key={team.id}
                    style={styles.teamCard}
                    onPress={() => handleTeamPress(team)}
                    activeOpacity={0.7}
                  >
                    <Image 
                      source={teamLogos[team.id]} 
                      style={styles.teamLogo}
                      resizeMode="contain"
                    />
                    <Text style={styles.teamTitle}>{team.title}</Text>
                    <Text style={styles.teamType}>{team.type}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          ))}
        </View>

        {/* Other Teams Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Other Teams</Text>
            <TouchableOpacity 
              style={styles.addTeamButton}
              onPress={handleAddTeam}
            >
              <Ionicons name="add" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
          
          {customTeams.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {customTeams.map((team) => (
                <TouchableOpacity
                  key={team.id}
                  style={styles.teamCard}
                  onPress={() => handleTeamPress(team)}
                  activeOpacity={0.7}
                >
                  <Image 
                    source={{ uri: team.logoUrl }} 
                    style={styles.teamLogo}
                    resizeMode="contain"
                  />
                  <Text style={styles.teamTitle}>{team.title}</Text>
                  <Text style={styles.teamType}>{team.type}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.emptyTeamsContainer}>
              <Text style={styles.emptyTeamsText}>No custom teams yet</Text>
              <Text style={styles.emptyTeamsSubtext}>Tap the + button to add a team</Text>
            </View>
          )}
        </View>

        {/* Navigation Hint */}
        <View style={styles.navHint}>
          <Text style={styles.navHintText}>Tap on events to see details</Text>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 0.5,
    borderBottomColor: '#333',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  addButton: {
    backgroundColor: '#BC8F8F',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  searchContainer: {
    padding: 20,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 25,
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  searchIcon: {
    marginRight: 12,
  },
  clearButton: {
    marginLeft: 8,
    padding: 2,
  },
  occasionCard: {
    backgroundColor: 'rgba(188, 143, 143, 0.1)',
    borderRadius: 15,
    marginRight: 15,
    padding: 15,
    minWidth: 150,
    borderWidth: 1,
    borderColor: 'rgba(188, 143, 143, 0.3)',
  },
  occasionTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  occasionType: {
    color: '#BC8F8F',
    fontSize: 14,
  },
  teamCard: {
    backgroundColor: 'rgba(188, 143, 143, 0.1)',
    borderRadius: 15,
    marginRight: 15,
    padding: 15,
    minWidth: 150,
    borderWidth: 1,
    borderColor: 'rgba(188, 143, 143, 0.3)',
  },
  teamTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  teamType: {
    color: '#BC8F8F',
    fontSize: 14,
  },
  noResultsContainer: {
    alignItems: 'center',
    padding: 40,
  },
  noResultsTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 15,
    marginBottom: 10,
  },
  noResultsText: {
    color: '#999',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
  },
  clearSearchButton: {
    backgroundColor: '#BC8F8F',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  clearSearchButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#fff',
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 15,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  addTeamButton: {
    backgroundColor: '#BC8F8F',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  majorEventCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 15,
    marginRight: 15,
    width: 200,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
    position: 'relative',
  },
  nextBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: '#BC8F8F',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    zIndex: 1,
  },
  nextBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  eventPhoto: {
    width: '100%',
    height: 120,
  },
  eventInfo: {
    padding: 20,
    alignItems: 'center',
  },
  eventTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 5,
    textAlign: 'center',
  },
  dateContainer: {
    alignItems: 'center',
    marginBottom: 5,
  },
  eventDate: {
    fontSize: 14,
    color: '#BC8F8F',
    marginBottom: 2,
    fontWeight: '600',
  },
  daysAway: {
    fontSize: 11,
    color: '#999',
    fontStyle: 'italic',
  },
  eventType: {
    fontSize: 12,
    color: '#999',
    marginBottom: 3,
  },
  eventVenue: {
    fontSize: 11,
    color: '#BC8F8F',
    marginBottom: 2,
    textAlign: 'center',
  },
  eventPrice: {
    fontSize: 11,
    color: '#BC8F8F',
    fontWeight: '600',
    textAlign: 'center',
  },
  seasonContainer: {
    marginBottom: 20,
  },
  seasonTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#BC8F8F',
    marginBottom: 10,
  },
  occasionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  occasionCard: {
    width: 180,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    marginRight: 15,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 100,
  },
  occasionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center',
  },
  occasionType: {
    fontSize: 13,
    color: '#BC8F8F',
    textAlign: 'center',
    fontWeight: '500',
  },

  conferenceContainer: {
    marginBottom: 20,
  },
  conferenceTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#BC8F8F',
    marginBottom: 10,
  },
  teamsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  teamCard: {
    width: 120,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 12,
    marginRight: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  teamLogo: {
    width: 40,
    height: 40,
    marginBottom: 6,
  },
  teamTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 2,
    textAlign: 'center',
  },
  teamType: {
    fontSize: 10,
    color: '#999',
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#0d0d0d',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    fontSize: 16,
    marginTop: 10,
  },
  navHint: {
    padding: 20,
    alignItems: 'center',
  },
  navHintText: {
    color: '#666',
    fontSize: 12,
    textAlign: 'center',
  },
  emptyTeamsContainer: {
    alignItems: 'center',
    padding: 40,
  },
  emptyTeamsText: {
    color: '#666',
    fontSize: 16,
    marginBottom: 8,
  },
  emptyTeamsSubtext: {
    color: '#999',
    fontSize: 14,
    textAlign: 'center',
  },
  localEventsContainer: {
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  localEventsButton: {
    backgroundColor: '#BC8F8F',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  localEventsButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
  },
  viewAllContainer: {
    paddingHorizontal: 20,
    marginTop: 15,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: '#BC8F8F',
  },
  viewAllButtonText: {
    color: '#BC8F8F',
    fontSize: 16,
    fontWeight: '600',
    marginRight: 8,
  },
});