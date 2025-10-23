import React, { useState, useEffect } from 'react';
import { Platform, View, Text, TextInput, TouchableOpacity, StyleSheet, ImageBackground, Alert, Image, SafeAreaView, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { auth, db } from '../firebase';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

export default function LoginScreen() {
  const { width } = useWindowDimensions();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loginAttempts, setLoginAttempts] = useState(0);
  const navigation = useNavigation();

  useEffect(() => {
    if (isLoading) {
      const timer = setTimeout(() => {
        setIsLoading(false);
        setError('Login attempt timed out. Please try again.');
      }, 10000); 

      return () => clearTimeout(timer);
    }
  }, [isLoading]);

  const handleLogin = async () => {
    if (isLoading) return;
    
    try {
      setIsLoading(true);
      setError(null);
      
      if (!email || !password) {
        throw new Error('Please enter both email and password');
      }

      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      console.log('User logged in successfully:', user.uid);
      
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (!userDoc.exists()) {
        console.log('Creating user document for:', user.uid);
      }
      
      setEmail('');
      setPassword('');
      setError(null);
      setLoginAttempts(0);

      navigation.replace('MainTabs');

    } catch (error) {
      console.error('Login error:', error);
      let errorMessage = 'Login failed. Please try again.';
      
      if (error.code === 'auth/user-not-found') {
        errorMessage = 'No account found with this email. Please sign up.';
      } else if (error.code === 'auth/wrong-password') {
        errorMessage = 'Incorrect password. Please try again.';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Please enter a valid email address.';
      } else if (error.code === 'auth/too-many-requests') {
        errorMessage = 'Too many failed attempts. Please try again later.';
      }
      
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSignUp = () => {
    navigation.navigate('Signup');
  };
  
  return (
    <View style={styles.container}>
      <ImageBackground 
        source={require('../assets/Outfit Buddy (1).png')} 
        style={styles.backgroundImage}
      >
        <View style={styles.contentContainer}>
          <View style={styles.logoContainer}>
            <Image
              source={require('../assets/Outfit Buddy (3).png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="rgba(255,255,255,0.7)"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>
          
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Password"
              placeholderTextColor="rgba(255,255,255,0.7)"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
          </View>
          
          <TouchableOpacity 
            style={[
              styles.button, 
              isLoading && styles.buttonDisabled,
              loginAttempts >= 3 && styles.buttonDisabled
            ]} 
            onPress={handleLogin}
            disabled={isLoading || loginAttempts >= 3}
          >
            <Text style={styles.buttonText}>
              {isLoading ? 'Logging in...' : 
               loginAttempts >= 3 ? 'Please wait...' : 
               'Login'}
            </Text>
          </TouchableOpacity>
          
          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}
          
          <TouchableOpacity onPress={toggleSignUp} style={styles.signUpLink}>
            <Text style={styles.signUpLinkText}>Don't have an account? Sign Up</Text>
          </TouchableOpacity>
          
        </View>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  backgroundImage: {
    flex: 1,
    resizeMode: 'cover',
  },
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  logo: {
    width: 320, 
    height: 100,
  },
  inputContainer: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 25,
    marginBottom: 15,
    borderColor: 'rgba(255,255,255,0.3)',
    borderWidth: 1,
  },
  input: {
    height: 50,
    padding: 15,
    color: '#000',
    fontSize: 16,
  },
  button: {
    backgroundColor: 'rgba(255,255,255,0.5)',
    padding: 15,
    borderRadius: 25,
    marginTop: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  buttonText: {
    color: 'black',
    fontSize: 18,
    fontWeight: 'bold',
  },
  errorText: {
    color: '#ff6b6b',
    textAlign: 'center',
    marginTop: 10,
  },
  signUpLink: {
    marginTop: 20,
    alignItems: 'center',
  },
  signUpLinkText: {
    color: 'black',
    fontSize: 16,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  errorContainer: {
    marginTop: 10,
    alignItems: 'center',
  },
});