import { useState } from 'react';
import { Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { getErrorMessage } from '../../api/errors';
import { AuthField, AuthScreen, PrimaryAction, SlideUpFade, authStyles } from '../../components/AuthUI';
import ErrorBanner from '../../components/ErrorBanner';
import { useAuth } from '../../context/AuthContext';
import type { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export default function RegisterScreen({ navigation }: Props) {
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const canSubmit =
    fullName.trim().length > 0 &&
    email.trim().length > 0 &&
    password.length > 0 &&
    passwordConfirmation.length > 0 &&
    !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) {
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await signUp({
        email: email.trim().toLowerCase(),
        full_name: fullName.trim(),
        phone_number: phoneNumber.trim() || undefined,
        password,
        password_confirmation: passwordConfirmation,
      });
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthScreen
      title="Create your account"
      subtitle="Join ReuseHub to buy and sell pre-loved items. No roles, no tiers — everyone can do both."
      footer={
        <View style={authStyles.footerRow}>
          <Text style={authStyles.footerText}>Already have an account? </Text>
          <Text style={authStyles.footerLinkStrong} onPress={() => navigation.navigate('Login')}>
            Log in
          </Text>
        </View>
      }
    >
      {formError ? <ErrorBanner message={formError} /> : null}
      <View style={authStyles.form}>
        <SlideUpFade delay={200}>
          <AuthField
            label="Full name"
            value={fullName}
            onChangeText={setFullName}
            placeholder="Jane Doe"
            autoCapitalize="words"
            editable={!submitting}
          />
        </SlideUpFade>
        <SlideUpFade delay={260}>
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
        <SlideUpFade delay={320}>
          <AuthField
            label="Phone number (optional)"
            value={phoneNumber}
            onChangeText={setPhoneNumber}
            placeholder="+255 700 000 000"
            keyboardType="phone-pad"
            autoComplete="tel"
            editable={!submitting}
          />
        </SlideUpFade>
        <SlideUpFade delay={380}>
          <AuthField
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="At least 8 characters"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            editable={!submitting}
          />
        </SlideUpFade>
        <SlideUpFade delay={440}>
          <AuthField
            label="Confirm password"
            value={passwordConfirmation}
            onChangeText={setPasswordConfirmation}
            placeholder="Repeat your password"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            onSubmitEditing={handleSubmit}
            editable={!submitting}
          />
        </SlideUpFade>
        <SlideUpFade delay={500}>
          <PrimaryAction title="Create account" loading={submitting} onPress={handleSubmit} />
        </SlideUpFade>
      </View>
    </AuthScreen>
  );
}