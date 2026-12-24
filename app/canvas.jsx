import { router, useLocalSearchParams } from "expo-router";
import { View, Text, Pressable, Share, StyleSheet, Platform, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEffect, useRef, useState } from "react";
import Markers from "../src/components/Markers";
import Sheet from "../src/components/Sheet";
import { Button, Message, Person } from "../src/components/ui";
import { useAuth } from "../src/lib/AuthProvider";
import { shareLink } from "../src/lib/links";
import { canSaveImage, saveImage } from "../src/lib/saveImage";
import { useDrawing } from "../src/lib/useDrawing";
import { supabase } from "../src/services/supabase/auth";
import { BOLD, DESK, FAINT, FONT, INK, MARKERS, PAPER } from "../src/theme";

const WEB    = Platform.OS === "web";
const SIZES  = [4, 10, 22]; // at the zoom a drawing opens at
const STATUS = { loading: "Loading…", saving: "Saving…", saved: "Saved", offline: "Not connected. Retrying…" };
const KEYS   = ["1 to 6: markers", "E: eraser", "[ and ]: line thickness", "Ctrl+Z: undo", "Space and drag: move around"];

export default function CanvasScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();
  const { user, loading } = useAuth();

  const {
    drawing, strokes, live, people, status, error, canUndo,
    newId, drawLive, cancel, finish, undo, remove,
  } = useDrawing(id, user);

  const [size, setSize]           = useState(null);
  const [color, setColor]         = useState(MARKERS[0].color);
  const [sizeIdx, setSizeIdx]     = useState(1);
  const [isEraser, setIsEraser]   = useState(false);
  const [copied, setCopied]       = useState(false);
  const [linkError, setLinkError] = useState(false);
  const [menu, setMenu]           = useState(false);
  const [news, setNews]           = useState(null);
  const [goTo, setGoTo]           = useState(null);

  const isOwner = !!drawing && user?.id === drawing.owner_id;
  const friends = people.filter((p) => p.id !== user?.id);

  useEffect(() => {
    if (!loading && !user) {
      router.replace({ pathname: "/auth", params: { mode: "login", next: `/canvas?id=${id}` } });
    }
  }, [loading, user, id]);

  // Say who comes and goes, but not who was already here when you arrived.
  const known = useRef(null);
  useEffect(() => {
    if (!people.length) return;
    const before = known.current;
    known.current = friends;
    if (!before) return;
    const came = friends.find((p) => !before.some((b) => b.id === p.id));
    const left = before.find((p) => !friends.some((f) => f.id === p.id));
    if (!came && !left) return;
    setNews(came ? `${came.name} joined` : `${left.name} left`);
  }, [people]);
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(() => setNews(null), 3500);
    return () => clearTimeout(timer);
  }, [news]);

  // Keyboard shortcuts
  const latest = useRef();
  latest.current = { undo, canUndo };
  useEffect(() => {
    if (!WEB) return;
    const press = (e) => {
      if (/input|textarea/i.test(e.target.tagName)) return;
      const key = e.key.toLowerCase();
      if (key === "z" && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
        e.preventDefault();
        if (latest.current.canUndo) latest.current.undo();
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (MARKERS[key - 1]) {
        setColor(MARKERS[key - 1].color);
        setIsEraser(false);
      } else if (key === "e") setIsEraser(true);
      else if (key === "[") setSizeIdx((i) => Math.max(0, i - 1));
      else if (key === "]") setSizeIdx((i) => Math.min(SIZES.length - 1, i + 1));
      else if (key === "escape") setMenu(false);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);

  // Jump to where a friend is drawing, or last drew.
  const findFriend = (friend) => {
    const last = [...strokes, ...live].findLast((s) => s.user_id === friend);
    if (last) setGoTo({ stroke: last });
  };

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/dashboard"));

  const handleShare = async () => {
    const { data: token, error } = await supabase.rpc("create_drawing_invite", { drawing_uuid: id });
    setLinkError(!!error);
    if (error) return;
    const link = shareLink(token);
    if (!WEB) {
      Share.share({ message: `Draw with me on InkLink: ${link}` });
      return;
    }
    // Phones have their own share sheet.
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: drawing.name, url: link });
        return;
      } catch (e) {
        if (e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", link);
    }
  };

  const handleDelete = () => {
    const doDelete = async () => {
      try {
        await remove();
        router.replace("/dashboard");
      } catch (e) {
        console.error(e);
        const message = "The drawing wasn't deleted. Check your connection and try again.";
        WEB ? window.alert(message) : Alert.alert("Couldn't delete", message);
      }
    };
    if (WEB) {
      if (window.confirm("Delete this drawing? This cannot be undone.")) doDelete();
    } else {
      Alert.alert("Delete drawing", "This cannot be undone.", [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: doDelete },
      ]);
    }
  };

  if (error) {
    return (
      <Message action="Go to your drawings" onPress={() => router.replace("/dashboard")}>
        {error}
      </Message>
    );
  }

  const empty = status === "saved" && !strokes.length && !live.length;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 10 }]}>
      <View style={styles.bar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={leave} style={styles.square}>
          <Text style={styles.backText}>←</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>
            {drawing ? drawing.name || "Untitled drawing" : "Loading…"}
          </Text>
          <Text
            aria-live="polite"
            style={[styles.status, (status === "offline" || linkError) && styles.warning]}
            numberOfLines={1}
          >
            {linkError ? "Couldn't make a link. Try again." : status === "saved" && news ? news : STATUS[status]}
          </Text>
        </View>
        <View style={styles.people}>
          {friends.slice(0, 3).map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={`Go to ${p.name}`}
              onPress={() => findFriend(p.id)}
              style={{ marginLeft: -8 }}
            >
              <Person id={p.id} name={p.name} size={34} label={false} />
            </Pressable>
          ))}
          {friends.length > 3 && <Text style={styles.more}>+{friends.length - 3}</Text>}
        </View>
        {isOwner && <Button title={copied ? "Copied" : "Share"} onPress={handleShare} style={styles.share} />}
        {(canSaveImage || isOwner) && (
          <Pressable accessibilityRole="button" accessibilityLabel="More" onPress={() => setMenu((m) => !m)} style={styles.square}>
            <View style={{ gap: 4 }}>
              {[0, 1, 2].map((i) => <View key={i} style={styles.dot} />)}
            </View>
          </Pressable>
        )}
      </View>

      <View
        style={{ flex: 1 }}
        onLayout={({ nativeEvent: { layout } }) =>
          setSize({ width: Math.floor(layout.width), height: Math.floor(layout.height) })
        }
      >
        {size && (
          <Sheet
            {...size}
            strokes={strokes}
            live={live}
            eraser={isEraser}
            ready={status !== "loading"}
            goTo={goTo}
            pen={{
              color: isEraser ? PAPER : color,
              width: SIZES[sizeIdx] * (isEraser ? 2.5 : 1),
              newId,
              onDraw: drawLive,
              onFinish: finish,
              onCancel: cancel,
            }}
          >
            {empty && (
              <View style={styles.hint}>
                <Text style={styles.hintText}>
                  {isOwner ? "Draw something, or press Share to invite friends." : "Draw something."}
                </Text>
              </View>
            )}
          </Sheet>
        )}
      </View>

      <Markers
        color={color}
        onColor={(c) => { setColor(c); setIsEraser(false); }}
        eraser={isEraser}
        onEraser={() => setIsEraser(true)}
        size={sizeIdx}
        onSize={() => setSizeIdx((i) => (i + 1) % SIZES.length)}
        canUndo={canUndo}
        onUndo={undo}
      />

      {menu && (
        <>
          <Pressable accessibilityLabel="Close menu" onPress={() => setMenu(false)} style={StyleSheet.absoluteFill} />
          <View style={[styles.menu, { top: insets.top + 62 }]}>
            {canSaveImage && (
              <Pressable
                accessibilityRole="button"
                disabled={!strokes.length}
                onPress={() => { setMenu(false); saveImage(strokes, drawing?.name); }}
                style={[styles.item, !strokes.length && { opacity: 0.4 }]}
              >
                <Text style={styles.itemText}>Save as image</Text>
              </Pressable>
            )}
            {isOwner && (
              <Pressable accessibilityRole="button" onPress={() => { setMenu(false); handleDelete(); }} style={styles.item}>
                <Text style={[styles.itemText, { color: "#B3123F" }]}>Delete drawing</Text>
              </Pressable>
            )}
            {WEB && size?.width >= 700 && (
              <View style={styles.keys}>
                {KEYS.map((k) => <Text key={k} style={styles.key}>{k}</Text>)}
              </View>
            )}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root:     { flex: 1, backgroundColor: DESK, paddingHorizontal: 12, gap: 10 },
  bar:      { flexDirection: "row", alignItems: "center", gap: 6 },
  square:   { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  backText: { fontFamily: BOLD, fontSize: 28, lineHeight: 34, color: INK },
  dot:      { width: 5, height: 5, borderRadius: 3, backgroundColor: INK },
  name:     { fontFamily: BOLD, fontSize: 20, lineHeight: 26, color: INK },
  status:   { fontFamily: FONT, fontSize: 14, lineHeight: 19, color: INK },
  warning:  { fontFamily: BOLD },
  people:   { flexDirection: "row", alignItems: "center", paddingLeft: 8 },
  more:     { fontFamily: BOLD, fontSize: 15, color: INK, marginLeft: 4 },
  share:    { minHeight: 44, paddingHorizontal: 18 },
  hint:     { ...StyleSheet.absoluteFillObject, pointerEvents: "none", alignItems: "center", justifyContent: "center" },
  hintText: { fontFamily: FONT, fontSize: 18, lineHeight: 26, color: FAINT, textAlign: "center", maxWidth: 260 },
  menu:     { position: "absolute", right: 12, minWidth: 220, backgroundColor: PAPER, borderRadius: 6, borderWidth: 3, borderColor: INK, paddingVertical: 6 },
  item:     { minHeight: 46, justifyContent: "center", paddingHorizontal: 18 },
  itemText: { fontFamily: BOLD, fontSize: 16, color: INK },
  keys:     { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 10, gap: 3 },
  key:      { fontFamily: FONT, fontSize: 14, lineHeight: 21, color: FAINT },
});
