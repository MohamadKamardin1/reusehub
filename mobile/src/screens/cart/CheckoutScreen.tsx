import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { checkoutCart } from '../../api/cart';
import { getErrorMessage } from '../../api/errors';
import Button from '../../components/Button';
import Card from '../../components/Card';
import TextInput from '../../components/TextInput';
import { useToast } from '../../context/ToastContext';
import type { RootStackParamList } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Checkout'>;

export default function CheckoutScreen({ navigation }: Props) {
  const { showToast } = useToast();
  const [shippingAddress, setShippingAddress] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePlaceOrder = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const order = await checkoutCart({
        payment_method: 'card',
        shipping_address: {
          address: shippingAddress.trim(),
          phone_number: phoneNumber.trim(),
        },
      });
      showToast('Order placed — complete payment to confirm.', { type: 'success' });
      navigation.replace('Payment', { orderId: order.id });
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView edges={['bottom']} style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>Shipping details</Text>
          <Text style={styles.body}>
            Your order is created from the items in your cart. After checkout you’ll confirm payment
            with ClickPesa.
          </Text>

          <Card style={styles.form}>
            <TextInput
              label="Shipping address"
              value={shippingAddress}
              onChangeText={(value) => {
                setShippingAddress(value);
                setError(null);
              }}
              placeholder="Street, area, city"
              multiline
            />
            <TextInput
              label="Phone number (for delivery)"
              value={phoneNumber}
              onChangeText={(value) => {
                setPhoneNumber(value);
                setError(null);
              }}
              placeholder="07XXXXXXXX"
              keyboardType="phone-pad"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </Card>

          <Button
            title="Place order"
            loading={submitting}
            onPress={() => void handlePlaceOrder()}
          />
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
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    ...typography.subtitle,
    fontWeight: '700',
  },
  body: {
    ...typography.body,
    color: colors.textSecondary,
  },
  form: {
    gap: spacing.md,
  },
  error: {
    ...typography.label,
    color: colors.error,
  },
});
