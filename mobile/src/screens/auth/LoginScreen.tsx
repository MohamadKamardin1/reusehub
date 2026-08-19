import { useState } from 'react';
import { Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { getErrorMessage } from '../../api/errors';
import { AuthField, AuthScreen, PrimaryAction, SlideUpFade, authStyles } from '../../components/AuthUI';
import ErrorBanner from '../../components/ErrorBanner';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
  const { signIn } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const canSubmit = email.trim().length > 0 && password.length > 0 && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) {
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await signIn({ email: email.trim().toLowerCase(), password });
    } catch (error) {
      setFormError(getErrorMessage(error));
      showToast('Login failed', { type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthScreen
      title="Welcome back"
      subtitle="Log in to keep buying and selling on ReuseHub"
      footer={
        <>
          <Text style={authStyles.footerLink} onPress={() => navigation.navigate('ForgotPassword')}>
            Forgot password?
          </Text>
          <View style={authStyles.footerRow}>
            <Text style={authStyles.footerText}>Don&apos;t have an account? </Text>
            <Text style={authStyles.footerLinkStrong} onPress={() => navigation.navigate('Register')}>
              Sign up
            </Text>
          </View>
        </>
      }
    >
      {formError ? <ErrorBanner message={formError} /> : null}
      <View style={authStyles.form}>
        <SlideUpFade delay={200}>
          <AuthField
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            editable={!submitting}
          />
        </SlideUpFade>
        <SlideUpFade delay={280}>
          <AuthField
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Your password"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="password"
            onSubmitEditing={handleSubmit}
            editable={!submitting}
          />
        </SlideUpFade>
        <SlideUpFade delay={360}>
          <PrimaryAction title="Log in" loading={submitting} onPress={handleSubmit} />
        </SlideUpFade>
      </View>
    </AuthScreen>
  );
}