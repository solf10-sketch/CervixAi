import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';

interface State { error: Error | null }

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (this.state.error) {
      const err = this.state.error;
      return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
          <Text style={styles.title}>🔴 Render Error</Text>
          <Text style={styles.name}>{err.name}</Text>
          <Text style={styles.message}>{err.message}</Text>
          <Text style={styles.stackLabel}>Stack:</Text>
          <Text style={styles.stack}>{err.stack}</Text>
          <TouchableOpacity style={styles.btn} onPress={() => this.setState({ error: null })}>
            <Text style={styles.btnText}>Tentar novamente</Text>
          </TouchableOpacity>
        </ScrollView>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1a1a1a' },
  content: { padding: 20, paddingTop: 60 },
  title: { color: '#ff4444', fontSize: 20, fontWeight: '800', marginBottom: 12 },
  name: { color: '#ff8888', fontSize: 16, fontWeight: '700', marginBottom: 8 },
  message: { color: '#ffcccc', fontSize: 14, lineHeight: 20, marginBottom: 16, backgroundColor: '#2a0000', padding: 12, borderRadius: 8 },
  stackLabel: { color: '#888', fontSize: 12, marginBottom: 4 },
  stack: { color: '#aaa', fontSize: 11, lineHeight: 16, fontFamily: 'monospace' },
  btn: { marginTop: 24, backgroundColor: '#333', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600' },
});
