
import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  FlatList, StyleSheet, ActivityIndicator,
  Alert, ScrollView
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { createClient } from '@supabase/supabase-js';
import { VideoView, useVideoPlayer } from 'expo-video';

const SUPABASE_URL = 'https://bavhladheuguygjuaolh.supabase.co';
const SUPABASE_KEY = 'sb_publishable_bYZ-xpR4yijR0zVMl5-d2w_Un1PaTK5';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const VIDEO_BUCKET = 'raytop videos';

function FeedVideo({ item }) {
  const player = useVideoPlayer(item.video_url, player => {
    player.loop = true;
  });

  return (
    <View style={styles.videoCard}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="cover"
        nativeControls
      />
      <Text style={styles.caption}>
        {item.caption || 'RayTop video'}
      </Text>
    </View>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [posts, setPosts] = useState([]);
  const [caption, setCaption] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data: listener } =
      supabase.auth.onAuthStateChange(
        (_event, currentSession) => {
          setSession(currentSession);
        }
      );

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) loadPosts();
  }, [session]);

  async function signUp() {
    if (!email.trim() || !password) {
      Alert.alert('RayTop', 'Enter email and password.');
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password
    });

    setLoading(false);

    if (error) {
      Alert.alert('Sign up failed', error.message);
    } else {
      Alert.alert(
        'RayTop',
        'Account created. Check your email if confirmation is required.'
      );
    }
  }

  async function signIn() {
    if (!email.trim() || !password) {
      Alert.alert('RayTop', 'Enter email and password.');
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });

    setLoading(false);

    if (error) {
      Alert.alert('Login failed', error.message);
    }
  }

  async function loadPosts() {
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      Alert.alert('Feed error', error.message);
      return;
    }

    setPosts(data || []);
  }

  async function uploadVideo() {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow access to your videos.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 1
    });

    if (result.canceled) return;

    const video = result.assets[0];

    setLoading(true);

    try {
      const response = await fetch(video.uri);
      const fileData = await response.arrayBuffer();

      const extension =
        video.fileName?.split('.').pop() || 'mp4';

      const filePath =
        `${session.user.id}/${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from(VIDEO_BUCKET)
        .upload(filePath, fileData, {
          contentType: video.mimeType || 'video/mp4',
          upsert: false
        });

      if (uploadError) throw uploadError;

      const { data: publicData } = supabase.storage
        .from(VIDEO_BUCKET)
        .getPublicUrl(filePath);

      const { error: postError } = await supabase
        .from('posts')
        .insert({
          user_id: session.user.id,
          caption: caption.trim(),
          video_url: publicData.publicUrl
        });

      if (postError) throw postError;

      setCaption('');

      Alert.alert('RayTop', 'Video uploaded successfully!');

      await loadPosts();

    } catch (error) {
      Alert.alert('Upload failed', error.message);
    }

    setLoading(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setPosts([]);
  }

  if (!session) {
    return (
      <ScrollView contentContainerStyle={styles.auth}>
        <Text style={styles.logo}>RayTop</Text>

        <Text style={styles.subtitle}>
          Connect. Create. Share.
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Email address"
          placeholderTextColor="#999"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor="#999"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        <TouchableOpacity
          style={styles.button}
          onPress={signIn}
          disabled={loading}
        >
          <Text style={styles.buttonText}>Log In</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={signUp}
          disabled={loading}
        >
          <Text style={styles.buttonText}>Create Account</Text>
        </TouchableOpacity>

        {loading && <ActivityIndicator color="#ff3158" />}
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.logoSmall}>RayTop</Text>

        <TouchableOpacity onPress={signOut}>
          <Text style={styles.logout}>Log out</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.uploadArea}>
        <TextInput
          style={styles.captionInput}
          placeholder="Write a caption..."
          placeholderTextColor="#aaa"
          value={caption}
          onChangeText={setCaption}
        />

        <TouchableOpacity
          style={styles.button}
          onPress={uploadVideo}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            ＋ Upload Video
          </Text>
        </TouchableOpacity>
      </View>

      {loading && <ActivityIndicator color="#ff3158" />}

      <FlatList
        data={posts}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => <FeedVideo item={item} />}
        onRefresh={loadPosts}
        refreshing={false}
        ListEmptyComponent={
          <Text style={styles.empty}>
            No videos yet. Be the first to post!
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090914'
  },
  auth: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 25,
    backgroundColor: '#090914'
  },
  logo: {
    color: '#ff3158',
    fontSize: 42,
    fontWeight: 'bold',
    textAlign: 'center'
  },
  subtitle: {
    color: 'white',
    textAlign: 'center',
    marginBottom: 35
  },
  input: {
    backgroundColor: '#19192a',
    color: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 15
  },
  button: {
    backgroundColor: '#ff3158',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginVertical: 8
  },
  secondaryButton: {
    backgroundColor: '#762cff',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginVertical: 8
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold'
  },
  header: {
    padding: 18,
    paddingTop: 45,
    backgroundColor: '#19192a',
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  logoSmall: {
    color: '#ff3158',
    fontSize: 25,
    fontWeight: 'bold'
  },
  logout: {
    color: 'white',
    padding: 8
  },
  uploadArea: {
    padding: 15
  },
  captionInput: {
    backgroundColor: '#19192a',
    color: 'white',
    padding: 13,
    borderRadius: 10
  },
  videoCard: {
    marginBottom: 20,
    backgroundColor: '#19192a'
  },
  video: {
    width: '100%',
    height: 430,
    backgroundColor: 'black'
  },
  caption: {
    color: 'white',
    padding: 12
  },
  empty: {
    color: '#aaa',
    textAlign: 'center',
    marginTop: 40
  }
});
