import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import { activateUser, fetchAdminUserDetail, suspendUser } from '../../api/admin';
import type { AdminUserDetail } from '../../api/types';
import Button from '../../components/Button';
import Card from '../../components/Card';
import type { RootStackParamList } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'AdminUserDetail'>;

export default function AdminUserDetailScreen({ route, navigation }: Props) {
  const { userId } = route.params;
  const [user, setUser] = useState<AdminUserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await fetchAdminUserDetail(userId);
        if (!cancelled) setUser(result);
      } catch {
        if (!cancelled) setError('Could not load this user.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function refresh() {
    try {
      setError(null);
      setUser(await fetchAdminUserDetail(userId));
    } catch {
      setError('Could not load this user.');
    }
  }

  async function toggleSuspension() {
    if (!user) return;
    setBusy(true);
    setActionError(null);
    try {
      if (user.is_suspended) await activateUser(user.id);
      else await suspendUser(user.id);
      await refresh();
    } catch {
      setActionError('That action could not be completed.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (error || !user) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error ?? 'Nothing to show.'}</Text>
        <Button title="Retry" onPress={() => void refresh()} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Card style={styles.card}>
        <Text style={styles.name}>{user.profile.full_name || 'No name provided'}</Text>
        <Text style={styles.email}>{user.email}</Text>
        <Text style={styles.meta}>
          {user.is_suspended ? 'Suspended' : 'Active'} · Member since{' '}
          {new Date(user.date_joined).toLocaleDateString()}
        </Text>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Activity</Text>
        <Row label="Listings" value={user.product_count} />
        <Row label="Orders (as buyer)" value={user.order_count} />
        <Row label="Items sold" value={user.sold_count} />
        <Row label="Wallet balance" value={`TZS ${Number(user.wallet_balance).toLocaleString()}`} />
      </Card>

      {actionError ? <Text style={styles.error}>{actionError}</Text> : null}

      <Button
        title={user.is_suspended ? 'Reactivate account' : 'Suspend account'}
        variant={user.is_suspended ? 'primary' : 'danger'}
        disabled={busy || user.is_staff}
        onPress={() => void toggleSuspension()}
      />
      {user.is_staff ? (
        <Text style={styles.hint}>Administrator accounts cannot be suspended.</Text>
      ) : null}

      <Button title="Back to users" variant="secondary" onPress={() => navigation.goBack()} />
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    gap: spacing.lg,
    padding: spacing.lg,
  },
  error: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
  },
  card: {
    gap: spacing.sm,
  },
  name: {
    ...typography.title,
    fontSize: 20,
  },
  email: {
    ...typography.body,
    color: colors.textSecondary,
  },
  meta: {
    ...typography.label,
  },
  sectionTitle: {
    ...typography.subtitle,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rowLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  rowValue: {
    ...typography.body,
    fontWeight: '600',
  },
  hint: {
    ...typography.label,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
