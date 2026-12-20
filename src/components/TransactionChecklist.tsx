import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import {
  getTransactionChecklist,
  saveTransactionChecklist,
  type TransactionTask,
} from "../services/transactionChecklist";

type TransactionChecklistProps = {
  productKey: string;
  productName: string;
};

export default function TransactionChecklist({
  productKey,
  productName,
}: TransactionChecklistProps) {
  const [tasks, setTasks] = useState<TransactionTask[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const loadVersion = useRef(0);
  const savingRef = useRef(false);

  const loadTasks = useCallback(async () => {
    const version = loadVersion.current + 1;
    loadVersion.current = version;
    setLoading(true);
    setError("");

    try {
      const savedTasks = await getTransactionChecklist(productKey);
      if (loadVersion.current === version) setTasks(savedTasks);
    } catch {
      if (loadVersion.current === version) {
        setError("Checklist gagal dimuat. Coba muat ulang.");
      }
    } finally {
      if (loadVersion.current === version) setLoading(false);
    }
  }, [productKey]);

  useEffect(() => {
    void loadTasks();
    return () => {
      loadVersion.current += 1;
    };
  }, [loadTasks]);

  const persistTasks = async (nextTasks: TransactionTask[]) => {
    if (savingRef.current) return false;

    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      await saveTransactionChecklist(productKey, nextTasks);
      setTasks(nextTasks);
      return true;
    } catch {
      setError("Perubahan checklist gagal disimpan. Coba lagi.");
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const addTask = async () => {
    const title = draft.trim().replace(/\s+/g, " ");
    if (!title || loading || saving) return;

    const task: TransactionTask = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title,
      completed: false,
    };

    if (await persistTasks([...tasks, task])) setDraft("");
  };

  const toggleTask = (taskId: string) => {
    const nextTasks = tasks.map((task) =>
      task.id === taskId ? { ...task, completed: !task.completed } : task
    );
    void persistTasks(nextTasks);
  };

  const removeTask = (taskId: string) => {
    void persistTasks(tasks.filter((task) => task.id !== taskId));
  };

  const completedCount = tasks.filter((task) => task.completed).length;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.heading}>Checklist Transaksi</Text>
          <Text style={styles.productName} numberOfLines={2}>
            {productName}
          </Text>
          <Text style={styles.progress}>
            {completedCount} dari {tasks.length} tugas selesai
          </Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Muat ulang checklist"
          disabled={loading || saving}
          onPress={() => void loadTasks()}
          style={[styles.refreshButton, (loading || saving) && styles.disabled]}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#ff6b00" />
          ) : (
            <Text style={styles.refreshText}>↻</Text>
          )}
        </TouchableOpacity>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!loading && tasks.length === 0 ? (
        <Text style={styles.empty}>Belum ada tugas. Tambahkan yang perlu disiapkan.</Text>
      ) : null}

      {tasks.map((task) => (
        <View key={task.id} style={styles.taskRow}>
          <TouchableOpacity
            accessibilityRole="checkbox"
            accessibilityLabel={task.title}
            accessibilityState={{ checked: task.completed, disabled: loading || saving }}
            disabled={loading || saving}
            onPress={() => toggleTask(task.id)}
            style={[
              styles.checkbox,
              task.completed && styles.checkboxChecked,
              (loading || saving) && styles.disabled,
            ]}
          >
            {task.completed ? <Text style={styles.checkmark}>✓</Text> : null}
          </TouchableOpacity>
          <Text
            style={[styles.taskTitle, task.completed && styles.taskCompleted]}
          >
            {task.title}
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Hapus tugas ${task.title}`}
            disabled={loading || saving}
            onPress={() => removeTask(task.id)}
            style={[styles.removeButton, (loading || saving) && styles.disabled]}
          >
            <Text style={styles.removeText}>Hapus</Text>
          </TouchableOpacity>
        </View>
      ))}

      <View style={styles.addRow}>
        <TextInput
          accessibilityLabel="Tugas baru"
          editable={!loading && !saving}
          maxLength={80}
          onChangeText={setDraft}
          onSubmitEditing={() => void addTask()}
          placeholder="Tambah tugas persiapan..."
          placeholderTextColor="#98a2b3"
          returnKeyType="done"
          style={styles.input}
          value={draft}
        />
        <TouchableOpacity
          accessibilityRole="button"
          disabled={!draft.trim() || loading || saving}
          onPress={() => void addTask()}
          style={[
            styles.addButton,
            (!draft.trim() || loading || saving) && styles.addButtonDisabled,
          ]}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Text style={styles.addButtonText}>Tambah</Text>
          )}
        </TouchableOpacity>
      </View>

      <Text style={styles.note}>Checklist ini tersimpan di perangkat untuk setiap barang.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderColor: "#e5e7eb",
    borderRadius: 18,
    borderWidth: 1,
    marginTop: 16,
    padding: 16,
  },
  header: {
    alignItems: "flex-start",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  headerCopy: { flex: 1, paddingRight: 12 },
  heading: { color: "#222222", fontSize: 18, fontWeight: "bold" },
  productName: { color: "#667085", fontSize: 13, lineHeight: 18, marginTop: 4 },
  progress: { color: "#ff6b00", fontSize: 12, fontWeight: "600", marginTop: 6 },
  refreshButton: {
    alignItems: "center",
    borderColor: "#ffd8bd",
    borderRadius: 12,
    borderWidth: 1,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  refreshText: { color: "#ff6b00", fontSize: 24, lineHeight: 28 },
  error: {
    backgroundColor: "#fff1f0",
    borderRadius: 10,
    color: "#b42318",
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
    padding: 10,
  },
  empty: { color: "#667085", fontSize: 13, paddingVertical: 10 },
  taskRow: {
    alignItems: "center",
    borderTopColor: "#f0f1f3",
    borderTopWidth: 1,
    flexDirection: "row",
    gap: 10,
    minHeight: 52,
    paddingVertical: 8,
  },
  checkbox: {
    alignItems: "center",
    borderColor: "#cbd5e1",
    borderRadius: 12,
    borderWidth: 1.5,
    height: 24,
    justifyContent: "center",
    width: 24,
  },
  checkboxChecked: { backgroundColor: "#ff6b00", borderColor: "#ff6b00" },
  checkmark: { color: "#ffffff", fontSize: 16, fontWeight: "bold", lineHeight: 20 },
  taskTitle: { color: "#344054", flex: 1, fontSize: 13, lineHeight: 18 },
  taskCompleted: { color: "#98a2b3", textDecorationLine: "line-through" },
  removeButton: { paddingHorizontal: 4, paddingVertical: 8 },
  removeText: { color: "#b42318", fontSize: 12, fontWeight: "600" },
  addRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  input: {
    backgroundColor: "#ffffff",
    borderColor: "#d0d5dd",
    borderRadius: 12,
    borderWidth: 1,
    color: "#222222",
    flex: 1,
    fontSize: 13,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  addButton: {
    alignItems: "center",
    backgroundColor: "#ff6b00",
    borderRadius: 12,
    justifyContent: "center",
    minWidth: 76,
    paddingHorizontal: 12,
  },
  addButtonDisabled: { opacity: 0.55 },
  addButtonText: { color: "#ffffff", fontSize: 13, fontWeight: "bold" },
  note: { color: "#98a2b3", fontSize: 11, lineHeight: 16, marginTop: 10 },
  disabled: { opacity: 0.55 },
});
