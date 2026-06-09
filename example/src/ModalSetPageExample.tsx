/**
 * Repro: setPage lands on the wrong index when called while the pager is
 * obscured by a presented modal.
 *
 * When `pagerRef.setPage(N)` is invoked from a synchronous callback that runs
 * immediately before a modal screen is popped, the pager advances by 2 pages
 * instead of 1 on iOS (new architecture, v8). React/JS state is correct; only
 * the visible native page is wrong.
 *
 * Steps:
 *   1. Open this example ("Modal SetPage Example").
 *   2. Tap "Open Modal".
 *   3. In the modal, tap "Submit & advance pager".
 *   4. Modal pops -> pager shows "Page 2" instead of "Page 1".
 *
 * Console shows the off-by-one directly:
 *   [setPage] 1
 *   [onPageSelected] 2
 *
 * "Advance pager directly" (no modal) works correctly, which isolates the
 * modal-obscured path as the trigger.
 *
 * Workaround: use setPageWithoutAnimation for this call site. The bug is
 * specific to the animated path (goTo's withAnimation transaction).
 *
 * This example registers two screens (ModalSetPageHome + ModalSetPageModal)
 * on the host App's native stack — see App.tsx.
 */
import * as React from 'react';
import { Text, View, Button, StyleSheet, SafeAreaView } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import PagerView from 'react-native-pager-view';

export type ModalSetPageParamList = {
  ModalSetPageHome: undefined;
  ModalSetPageModal: { onSubmit: () => void };
};

const PAGES = ['Page 0', 'Page 1', 'Page 2'];
const PAGE_COLORS = ['#fde2e2', '#e2fde6', '#e2e8fd'];

export function ModalSetPageHomeScreen() {
  const pagerRef = React.useRef<PagerView>(null);
  // currentPage is for display only; the pager is controlled imperatively.
  const [currentPage, setCurrentPage] = React.useState(0);
  const navigation =
    useNavigation<
      NativeStackNavigationProp<ModalSetPageParamList, 'ModalSetPageHome'>
    >();

  const advancePager = React.useCallback(() => {
    const next = currentPage + 1;
    console.log('[setPage]', next);
    pagerRef.current?.setPage(next);
    setCurrentPage(next);
  }, [currentPage]);

  const openModal = React.useCallback(() => {
    navigation.navigate('ModalSetPageModal', { onSubmit: advancePager });
  }, [advancePager, navigation]);

  return (
    <SafeAreaView style={styles.flex}>
      <View style={styles.controls}>
        <Text style={styles.label}>Last requested page: {currentPage}</Text>
        <Button title="Advance pager directly" onPress={advancePager} />
        <Button title="Open Modal" onPress={openModal} />
      </View>
      <PagerView
        ref={pagerRef}
        style={styles.flex}
        onPageSelected={(e) => {
          console.log('[onPageSelected]', e.nativeEvent.position);
        }}
      >
        {PAGES.map((label, i) => (
          <View
            key={label}
            style={[styles.page, { backgroundColor: PAGE_COLORS[i] }]}
          >
            <Text style={styles.pageLabel}>{label}</Text>
          </View>
        ))}
      </PagerView>
    </SafeAreaView>
  );
}

export function ModalSetPageModalScreen() {
  const navigation =
    useNavigation<
      NativeStackNavigationProp<ModalSetPageParamList, 'ModalSetPageModal'>
    >();
  const route = useRoute<RouteProp<ModalSetPageParamList, 'ModalSetPageModal'>>();

  const submit = React.useCallback(() => {
    // Synchronously: invoke the parent callback (which calls setPage on the
    // pager underneath this modal), THEN pop the modal off the stack.
    route.params.onSubmit();
    navigation.popTo('ModalSetPageHome');
  }, [navigation, route]);

  return (
    <SafeAreaView style={styles.flex}>
      <View style={styles.controls}>
        <Text style={styles.label}>Modal screen</Text>
        <Button title="Submit & advance pager" onPress={submit} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  controls: { padding: 16, gap: 8 },
  label: { fontSize: 14, color: '#444' },
  page: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pageLabel: { fontSize: 32, fontWeight: '600' },
});
