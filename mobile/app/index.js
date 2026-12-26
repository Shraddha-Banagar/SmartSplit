import { Redirect } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { Loading } from '../src/components/UI';

export default function Index() {
  const { isAuthed, loading } = useAuth();
  if (loading) return <Loading label="Loading SmartSplit..." />;
  return <Redirect href={isAuthed ? '/(tabs)/home' : '/(auth)/login'} />;
}
