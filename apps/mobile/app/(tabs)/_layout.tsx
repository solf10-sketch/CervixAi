import { Text } from 'react-native';
import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#1e3a5f',
        tabBarInactiveTintColor: '#9ca3af',
        tabBarStyle: { borderTopColor: '#e5e7eb' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Pacientes', tabBarIcon: ({ color }) => <TabIcon label="👤" color={color} /> }}
      />
      <Tabs.Screen
        name="capture"
        options={{ title: 'Capturar', tabBarIcon: ({ color }) => <TabIcon label="📷" color={color} /> }}
      />
      <Tabs.Screen
        name="results"
        options={{ title: 'Resultado', tabBarIcon: ({ color }) => <TabIcon label="📊" color={color} />, href: null }}
      />
      <Tabs.Screen
        name="history"
        options={{ title: 'Histórico', tabBarIcon: ({ color }) => <TabIcon label="📋" color={color} /> }}
      />
    </Tabs>
  );
}

function TabIcon({ label, color }: { label: string; color: string }) {
  return <Text style={{ fontSize: 20, opacity: color === '#9ca3af' ? 0.5 : 1 }}>{label}</Text>;
}
