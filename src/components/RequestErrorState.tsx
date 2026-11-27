import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

export function RequestErrorState({
  title = 'Não foi possível atualizar',
  message = 'Sem conexão ou serviço indisponível. Verifique sua internet e tente novamente.',
  onRetry,
  testID = 'mobile-request-error',
  retryTestID = 'mobile-request-retry',
}: {
  title?: string;
  message?: string;
  onRetry: () => void;
  testID?: string;
  retryTestID?: string;
}) {
  return (
    <View style={styles.card} testID={testID}>
      <View style={styles.icon}>
        <Ionicons name="cloud-offline-outline" size={24} color={colors.accent} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      <TouchableOpacity
        accessibilityRole="button"
        testID={retryTestID}
        style={styles.button}
        onPress={onRetry}
      >
        <Text style={styles.buttonText}>Tentar novamente</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    backgroundColor: '#0C1018',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.14)',
    borderRadius: 16,
    padding: 18,
    marginVertical: 10,
  },
  icon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#071a31',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  title: { color: '#F1F5F9', fontSize: 15, fontWeight: '800' },
  message: {
    color: '#94A3B8',
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    maxWidth: 360,
    marginTop: 4,
  },
  button: {
    backgroundColor: colors.accent,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 12,
  },
  buttonText: { color: colors.onAccent, fontSize: 11, fontWeight: '800' },
});
