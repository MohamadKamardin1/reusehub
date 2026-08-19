import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { fetchPaymentStatus, initiatePayment, verifyPayment } from '../../api/payments';
import type { PaymentState } from '../../api/types';
import Button from '../../components/Button';
import Card from '../../components/Card';
import TextInput from '../../components/TextInput';
import type { RootStackParamList } from '../../navigation/types';
import { colors, spacing } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Payment'>;

type ScreenState = 'loading' | 'idle' | 'starting' | 'pending' | 'success' | 'failed';

/** ClickPesa Tanzanian numbers are 9 digits after the 255 country code. */
const PHONE_RE = /^255\d{9}$/;

const POLL_INTERVALS_MS = [3000, 5000, 10000, 15000, 15000];

export default function PaymentScreen({ navigation, route }: Props) {
  const { orderId } = route.params;

  const [screen, setScreen] = useState<ScreenState>('loading');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [state, setState] = useState<PaymentState | null>(null);

  const orderTotal = state?.payment?.amount;
  const orderStatusLabel = state?.order.status_label;

  const applyState = useCallback((next: PaymentState) => {
    setState(next);
    setErrorMessage(null);
    if (next.payment?.status === 'successful' || next.order.status === 'paid') {
      setScreen('success');
    } else if (next.payment?.status === 'failed' || next.payment?.status === 'expired') {
      setScreen('failed');
    } else if (next.payment?.status === 'pending') {
      setScreen('pending');
    } else {
      setScreen('idle');
    }
  }, []);

  // Initial load: resume an in-flight payment if one exists, otherwise show the form.
  useEffect(() => {
    let active = true;
    fetchPaymentStatus(orderId)
      .then((next) => {
        if (active) {
          applyState(next);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(
            error instanceof Error ? error.message : 'Could not load payment details.',
          );
          setScreen('idle');
        }
      });
    return () => {
      active = false;
    };
  }, [orderId, applyState]);

  // Poll with backoff while a payment is awaiting confirmation from ClickPesa.
  useEffect(() => {
    if (screen !== 'pending') {
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const poll = async () => {
      try {
        const next = await fetchPaymentStatus(orderId);
        if (cancelled) {
          return;
        }
        setState(next);
        if (next.payment?.status === 'successful' || next.order.status === 'paid') {
          setScreen('success');
          return;
        }
        if (next.payment?.status === 'failed' || next.payment?.status === 'expired') {
          setScreen('failed');
          return;
        }
      } catch {
        // Transient network failure — keep polling; the manual "check status"
        // button remains available.
      }
      if (cancelled) {
        return;
      }
      const delay = POLL_INTERVALS_MS[Math.min(attempt, POLL_INTERVALS_MS.length - 1)];
      attempt += 1;
      timer = setTimeout(poll, delay);
    };

    timer = setTimeout(poll, POLL_INTERVALS_MS[0]);
    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [screen, orderId]);

  const handleStart = useCallback(async () => {
    if (!PHONE_RE.test(phoneNumber)) {
      setErrorMessage('Enter a valid Tanzanian number, e.g. 255712345678.');
      return;
    }
    setScreen('starting');
    setErrorMessage(null);
    try {
      const next = await initiatePayment(orderId, phoneNumber);
      applyState(next);
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Payment could not be started.');
      setScreen('idle');
    }
  }, [phoneNumber, orderId, applyState]);

  const handleVerify = useCallback(async () => {
    setErrorMessage(null);
    try {
      const next = await verifyPayment(orderId);
      applyState(next);
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Could not reach ClickPesa. Try again.',
      );
    }
  }, [orderId, applyState]);

  const handleRetry = useCallback(() => {
    setErrorMessage(null);
    setPhoneNumber('');
    setState(null);
    setScreen('idle');
  }, []);

  if (screen === 'loading') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView edges={['bottom']} style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.content}>
          <Card style={styles.card}>
            <Text style={styles.amountLabel}>Amount due</Text>
            <Text style={styles.amount}>{orderTotal != null ? `TZS ${orderTotal}` : '—'}</Text>
            {orderStatusLabel ? (
              <Text style={styles.statusText}>Order status: {orderStatusLabel}</Text>
            ) : null}
          </Card>

          {screen === 'idle' ? (
            <View style={styles.section}>
              <Text style={styles.title}>Pay with ClickPesa</Text>
              <Text style={styles.body}>
                Enter the mobile money number linked to your account. A USSD payment request will be
                sent to your phone — confirm it with your PIN.
              </Text>
              <TextInput
                label="Mobile money number"
                value={phoneNumber}
                onChangeText={(value) => {
                  setPhoneNumber(value.replace(/[^0-9]/g, ''));
                  setErrorMessage(null);
                }}
                placeholder="2557XXXXXXXX"
                keyboardType="phone-pad"
                maxLength={12}
                error={errorMessage ?? undefined}
                autoComplete="tel"
              />
              <Button title="Pay now" onPress={handleStart} style={styles.spacer} />
            </View>
          ) : null}

          {screen === 'starting' ? (
            <View style={styles.section}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.title}>Contacting ClickPesa…</Text>
            </View>
          ) : null}

          {screen === 'pending' ? (
            <View style={styles.section}>
              <View style={styles.pendingRow}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.title}>Waiting for confirmation…</Text>
              </View>
              <Text style={styles.body}>
                If the USSD prompt hasn’t appeared, dial *150*00# and complete the request. Your
                payment is confirmed by ClickPesa before we record it.
              </Text>
              <Button
                title="I’ve paid — check status"
                variant="secondary"
                onPress={handleVerify}
                style={styles.spacer}
              />
              {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
            </View>
          ) : null}

          {screen === 'success' ? (
            <View style={styles.section}>
              <Text style={styles.successTitle}>Payment received</Text>
              <Text style={styles.body}>
                Thank you! ClickPesa confirmed your payment and the order has been updated.
              </Text>
              <Button
                title="Back to order"
                onPress={() => navigation.goBack()}
                style={styles.spacer}
              />
            </View>
          ) : null}

          {screen === 'failed' ? (
            <View style={styles.section}>
              <Text style={styles.failedTitle}>Payment not confirmed</Text>
              <Text style={styles.body}>
                ClickPesa reported {state?.payment?.status_label ?? 'a problem'}. You can check the
                status again — it may still complete — or start a new attempt.
              </Text>
              <Button
                title="Check status again"
                variant="secondary"
                onPress={handleVerify}
                style={styles.spacer}
              />
              <Button title="Try again" onPress={handleRetry} style={styles.spacer} />
              {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  card: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  amountLabel: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  amount: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.xs,
  },
  statusText: {
    marginTop: spacing.xs,
    fontSize: 13,
    color: colors.textSecondary,
  },
  section: {
    gap: spacing.md,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  successTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.success,
  },
  failedTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.error,
  },
  errorText: {
    fontSize: 13,
    color: colors.error,
  },
  spacer: {
    marginTop: spacing.sm,
  },
});
