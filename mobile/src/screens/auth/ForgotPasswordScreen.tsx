import { StyleSheet, Text } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import Card from '../../components/Card';
import Button from '../../components/Button';
import type { AuthStackParamList } from '../../navigation/types';
import { colors, typography } from '../../theme';
import AuthScreenLayout from './AuthScreenLayout';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

/**
 * The backend has no password-reset endpoint yet (Prompt 02 shipped only
 * register/login/refresh/logout/me). Until that exists we show an honest
 * placeholder instead of faking an API call.
 */
export default function ForgotPasswordScreen({ navigation }: Props) {
  return (
    <AuthScreenLayout
      title="Reset your password"
      subtitle="We're still setting this up."
      footer={
        <Text style={styles.link} onPress={() => navigation.navigate('Login')}>
          Back to log in
        </Text>
      }
    >
      <Card>
        <Text style={typography.body}>
          Password reset isn&apos;t available yet. Please contact support to recover access to your
          account.
        </Text>
      </Card>
      <Button
        title="Back to log in"
        variant="secondary"
        onPress={() => navigation.navigate('Login')}
      />
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  link: {
    color: colors.primary,
    fontWeight: '600',
    textAlign: 'center',
  },
});
