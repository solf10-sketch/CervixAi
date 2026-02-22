import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ActivityIndicator, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../../stores/authStore';

export default function LoginScreen() {
  const router = useRouter();
  const { login, isAuthenticated, isLoading, error, clearError } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (isAuthenticated) router.replace('/');
  }, [isAuthenticated]);

  useEffect(() => {
    if (error) {
      Alert.alert('Erro de autenticação', error, [{ text: 'OK', onPress: clearError }]);
    }
  }, [error]);

  const handleLogin = () => {
    if (!email || !password) {
      Alert.alert('Campos obrigatórios', 'Informe e-mail e senha.');
      return;
    }
    login(email, password);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.inner}>
        {/* Logo / Header */}
        <View style={styles.logoSection}>
          <View style={styles.logoMark}>
            <Text style={styles.logoSymbol}>⊕</Text>
          </View>
          <Text style={styles.appName}>CervixAI</Text>
          <Text style={styles.subtitle}>Sistema de Triagem Cervical</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <Text style={styles.label}>E-mail profissional</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="medico@hospital.com"
            placeholderTextColor="#9ca3af"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.label}>Senha</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            placeholderTextColor="#9ca3af"
            secureTextEntry
            onSubmitEditing={handleLogin}
            returnKeyType="done"
          />

          <TouchableOpacity
            style={[styles.loginButton, isLoading && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.loginButtonText}>Entrar</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Disclaimer */}
        <Text style={styles.footerDisclaimer}>
          Uso exclusivo para profissionais de saúde habilitados.{'\n'}
          CFM / Lei 13.787/2018
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  inner: { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  logoSection: { alignItems: 'center', marginBottom: 40 },
  logoMark: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: '#1e3a5f', alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  logoSymbol: { fontSize: 36, color: '#fff' },
  appName: { fontSize: 32, fontWeight: '800', color: '#1e3a5f' },
  subtitle: { fontSize: 14, color: '#64748b', marginTop: 4 },
  form: { gap: 4 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 4, marginTop: 12 },
  input: {
    borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10,
    padding: 14, fontSize: 16, backgroundColor: '#fff', color: '#111827',
  },
  loginButton: {
    marginTop: 24, backgroundColor: '#1e3a5f', borderRadius: 10,
    padding: 16, alignItems: 'center',
  },
  loginButtonDisabled: { backgroundColor: '#93c5fd' },
  loginButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  footerDisclaimer: {
    textAlign: 'center', fontSize: 11, color: '#9ca3af',
    marginTop: 40, lineHeight: 18,
  },
});
