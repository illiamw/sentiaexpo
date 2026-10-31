
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert, Platform, SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";

import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import * as DocumentPicker from "expo-document-picker";

import { useRouter } from "expo-router";

const API_URL = "http://127.0.0.1:8000";

export default function HomeScreen() {
  const router = useRouter();

  const recorder = useAudioRecorder(
    RecordingPresets.HIGH_QUALITY
  );

  const [nomePaciente, setNomePaciente] = useState("");
  const [gravando, setGravando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [tempo, setTempo] = useState(0);

  const nomeValido =
    nomePaciente.trim().length >= 4 &&
    /^[A-Za-zÀ-ÿ\s]+$/.test(nomePaciente.trim());

  // Atualiza o cronômetro durante a gravação
  useEffect(() => {
    if (!gravando) return;

    const intervalo = setInterval(() => {
      setTempo((atual) => atual + 1);
    }, 1000);

    return () => clearInterval(intervalo);
  }, [gravando]);

  const formatarTempo = (segundos: number) => {
    const minutos = Math.floor(segundos / 60);
    const segundosRestantes = segundos % 60;

    return `${String(minutos).padStart(2, "0")}:${String(
      segundosRestantes
    ).padStart(2, "0")}`;
  };

  // Solicita permissão e inicia a gravação
  const iniciarGravacao = async () => {
    try {
      const permissao =
        await requestRecordingPermissionsAsync();

      if (!permissao.granted) {
        Alert.alert(
          "Permissão necessária",
          "Permita o acesso ao microfone para gravar a sessão."
        );
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await recorder.prepareToRecordAsync();
      recorder.record();

      setTempo(0);
      setGravando(true);
    } catch (error) {
      console.error("Erro ao iniciar gravação:", error);

      Alert.alert(
        "Erro",
        "Não foi possível iniciar a gravação."
      );
    }
  };

  // Envia o arquivo de áudio para a API
  const enviarAudio = async (
    uri: string,
    nomeArquivo: string,
    mimeType: string
  ) => {
    try {
      setEnviando(true);

      const formData = new FormData();

      if (Platform.OS === "web") {
          // Expo Web: converte a URI blob em Blob
          const respostaAudio = await fetch(uri);
          const blobAudio = await respostaAudio.blob();

          formData.append(
              "audio",
              blobAudio,
              nomeArquivo
          );
      } else {
          // Android / iOS: utiliza URI do arquivo
          formData.append("audio", {
              uri,
              name: nomeArquivo,
              type: mimeType,
          } as any);
      }

      // DEBUG: dados da requisição
      console.log("========== ENVIO DE ÁUDIO ==========");
      console.log("URL:", `${API_URL}/relatorio/${nomePaciente}`);
      console.log("Método: POST");
      console.log("Content-Type: multipart/form-data");

      console.log("FormData:", formData);

      console.log("URI do arquivo:", uri);
      console.log("Nome do arquivo:", nomeArquivo);
      console.log("MIME Type:", mimeType);

      console.log("====================================");

      const nome = encodeURIComponent(nomePaciente.trim());

      const response = await fetch(
        `${API_URL}/relatorio/${nome}`,
        {
          method: "POST",
          body: formData,
        }
      );

      const resultado = await response.json();

      if (!response.ok) {
        throw new Error(
          resultado.detail || "Erro ao processar o áudio."
        );
      }

      // Encaminha o resultado para a tela de relatório
      router.push({
        pathname: "/relatorio",
        params: {
          nome_paciente: nomePaciente.trim(),
          id_sessao: String(
            resultado.id_sessao ??
            resultado.id ??
            resultado.session_id ??
            ""
          ),
          resposta: JSON.stringify(resultado),
        },
      });

    } catch (error: any) {
      console.error("Erro no envio:", error);

      Alert.alert(
        "Erro no envio",
        error.message || "Não foi possível enviar o áudio."
      );
    } finally {
      setEnviando(false);
    }
  };

  // Encerra a gravação e envia o arquivo
  const encerrarGravacao = async () => {
    try {
      setGravando(false);

      await recorder.stop();

      const uri = recorder.uri;

      if (!uri) {
        throw new Error("Arquivo de gravação não encontrado.");
      }

      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });

      await enviarAudio(
        uri,
        `sessao_${Date.now()}.m4a`,
        "audio/m4a"
      );

    } catch (error: any) {
      console.error("Erro ao encerrar gravação:", error);

      Alert.alert(
        "Erro",
        error.message || "Não foi possível finalizar a gravação."
      );
    }
  };

  // Seleciona um arquivo de áudio do dispositivo
  const selecionarAudio = async () => {
    try {
      const resultado =
        await DocumentPicker.getDocumentAsync({
          type: "audio/*",
          copyToCacheDirectory: true,
          multiple: false,
        });

      if (resultado.canceled) return;

      const arquivo = resultado.assets[0];

      const extensao = arquivo.name
        .split(".")
        .pop()
        ?.toLowerCase();

      const extensoesPermitidas = ["mp3", "wav", "m4a"];

      if (!extensao || !extensoesPermitidas.includes(extensao)) {
        Alert.alert(
          "Formato inválido",
          "Selecione um arquivo MP3, WAV ou M4A."
        );
        return;
      }

      const mimeTypes: Record<string, string> = {
        mp3: "audio/mpeg",
        wav: "audio/wav",
        m4a: "audio/mp4",
      };

      await enviarAudio(
        arquivo.uri,
        arquivo.name,
        mimeTypes[extensao]
      );

    } catch (error: any) {
      console.error("Erro ao selecionar áudio:", error);

      Alert.alert(
        "Erro",
        "Não foi possível selecionar o arquivo."
      );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>SentiA</Text>

        <Text style={styles.subtitle}>
          Registro e acompanhamento de sessões
        </Text>

        {/* Nome do paciente */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>
            Nome do paciente
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Digite o nome do paciente"
            placeholderTextColor="#A0AAB3"
            value={nomePaciente}
            onChangeText={(texto) => {
              setNomePaciente(
                texto.replace(/[^A-Za-zÀ-ÿ\s]/g, "")
              );
            }}
            autoCapitalize="words"
            maxLength={80}
            editable={!gravando && !enviando}
          />

          {!!nomePaciente && !nomeValido && (
            <Text style={styles.errorText}>
              Informe um nome com pelo menos 4 caracteres.
            </Text>
          )}
        </View>

        {/* Área de gravação */}
        <View style={styles.recordContainer}>
          <Text style={styles.sectionTitle}>
            Iniciar sessão
          </Text>

          <Text style={styles.description}>
            Monitoramento de áudio da sessão
          </Text>

          <View style={styles.recordCircle}>
            <View style={styles.innerCircle}>
              <Text style={styles.microphone}>
                🎙️
              </Text>
            </View>
          </View>

          <Text style={styles.timer}>
            {formatarTempo(tempo)}
          </Text>

          <TouchableOpacity
            style={[
              styles.recordButton,
              gravando && styles.stopButton,
              (!nomeValido || enviando) && styles.disabledButton,
            ]}
            disabled={!nomeValido || enviando}
            onPress={
              gravando
                ? encerrarGravacao
                : iniciarGravacao
            }
          >
            {enviando ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.recordButtonText}>
                {gravando
                  ? "■  Encerrar gravação"
                  : "●  Iniciar sessão"}
              </Text>
            )}
          </TouchableOpacity>

          {gravando && (
            <Text style={styles.recordingText}>
              ● Gravando áudio...
            </Text>
          )}
        </View>

        {/* Separador */}
        <View style={styles.separator}>
          <View style={styles.separatorLine} />
          <Text style={styles.orText}>OU</Text>
          <View style={styles.separatorLine} />
        </View>

        {/* Upload */}
        <TouchableOpacity
          style={[
            styles.uploadContainer,
            !nomeValido && styles.disabledUpload,
          ]}
          disabled={!nomeValido || gravando || enviando}
          onPress={selecionarAudio}
        >
          {enviando ? (
            <ActivityIndicator color="#267C85" size="large" />
          ) : (
            <>
              <Text style={styles.folderIcon}>📁</Text>

              <Text style={styles.uploadTitle}>
                Enviar arquivo de áudio
              </Text>

              <Text style={styles.uploadDescription}>
                MP3, WAV e M4A suportados
              </Text>
            </>
          )}
        </TouchableOpacity>

        {!nomeValido && (
          <Text style={styles.footerText}>
            Informe o nome do paciente para habilitar as opções.
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F9FC",
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 25,
    paddingTop: 35,
    paddingBottom: 35,
    alignItems: "center",
  },
  title: {
    fontSize: 30,
    fontWeight: "bold",
    color: "#24545B",
  },
  subtitle: {
    fontSize: 15,
    color: "#89939D",
    marginTop: 8,
    marginBottom: 30,
    textAlign: "center",
  },
  inputContainer: {
    width: "100%",
    marginBottom: 30,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#34495E",
    marginBottom: 8,
  },
  input: {
    height: 52,
    borderWidth: 1.5,
    borderColor: "#D5DCE2",
    borderRadius: 12,
    paddingHorizontal: 15,
    fontSize: 15,
    backgroundColor: "#FFFFFF",
    color: "#34495E",
  },
  errorText: {
    color: "#E5484D",
    fontSize: 12,
    marginTop: 6,
  },
  recordContainer: {
    width: "100%",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#24545B",
  },
  description: {
    fontSize: 15,
    color: "#89939D",
    marginTop: 8,
  },
  recordCircle: {
    width: 210,
    height: 210,
    borderRadius: 105,
    borderWidth: 3,
    borderColor: "#DCEFED",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 25,
  },
  innerCircle: {
    width: 155,
    height: 155,
    borderRadius: 80,
    borderWidth: 4,
    borderColor: "#287F85",
    justifyContent: "center",
    alignItems: "center",
  },
  microphone: {
    fontSize: 48,
  },
  timer: {
    fontSize: 21,
    fontWeight: "bold",
    color: "#39949A",
    marginTop: 15,
  },
  recordButton: {
    width: "100%",
    height: 54,
    borderRadius: 14,
    backgroundColor: "#EF4449",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 22,
    elevation: 3,
  },
  stopButton: {
    backgroundColor: "#D9363E",
  },
  disabledButton: {
    backgroundColor: "#BFC5CB",
    opacity: 0.65,
  },
  recordButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },
  recordingText: {
    marginTop: 12,
    color: "#E5484D",
    fontSize: 13,
  },
  separator: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    marginVertical: 25,
  },
  separatorLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#E0E5EA",
  },
  orText: {
    color: "#9AA2AA",
    fontWeight: "600",
    marginHorizontal: 12,
  },
  uploadContainer: {
    width: "100%",
    minHeight: 150,
    borderWidth: 2,
    borderColor: "#D5DCE2",
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    padding: 15,
  },
  disabledUpload: {
    opacity: 0.45,
  },
  folderIcon: {
    fontSize: 34,
    marginBottom: 8,
  },
  uploadTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#45515D",
  },
  uploadDescription: {
    color: "#A0AAB3",
    fontSize: 13,
    marginTop: 8,
  },
  footerText: {
    fontSize: 12,
    color: "#89939D",
    textAlign: "center",
    marginTop: 15,
  },
});
