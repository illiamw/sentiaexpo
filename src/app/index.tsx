
import { File } from "expo-file-system";
import { fetch as expoFetch } from "expo/fetch";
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

const API_URL = process.env.EXPO_PUBLIC_API_URL;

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


  const enviarAudio = async (
    uri: string,
    nomeArquivo: string,
    mimeType: string
  ) => {
    try {
      setEnviando(true);

      const nome = encodeURIComponent(nomePaciente.trim());

      const formData = new FormData();

      // Mapeamento de MIME types para extensões
      const MIME_EXTENSOES: Record<string, string> = {
        "audio/mp4": ".mp4",
        "audio/m4a": ".m4a",
        "audio/x-m4a": ".m4a",
        "audio/mpeg": ".mp3",
        "audio/mp3": ".mp3",
        "audio/wav": ".wav",
        "audio/x-wav": ".wav",
        "audio/wave": ".wav",
        "audio/aac": ".aac",
        "audio/ogg": ".ogg",
        "audio/opus": ".opus",
        "audio/webm": ".webm",
        "audio/3gpp": ".3gp",
        "audio/amr": ".amr",
        "audio/flac": ".flac",
        "audio/x-flac": ".flac",
        "audio/x-ms-wma": ".wma",
        "audio/aiff": ".aiff",
        "audio/x-aiff": ".aiff",
      };

      // Normaliza o MIME type
      const tipoMime = (mimeType || "application/octet-stream")
        .split(";")[0]
        .trim()
        .toLowerCase();

      // Preserva o nome original
      const nomeOriginal = nomeArquivo || `gravacao_${Date.now()}`;

      // Verifica se já possui extensão
      const possuiExtensao = /\.[a-zA-Z0-9]{2,8}$/.test(nomeOriginal);

      // Acrescenta extensão somente quando necessário
      let nomeFinal = nomeOriginal;

      if (!possuiExtensao) {
        const extensao = MIME_EXTENSOES[tipoMime];

        if (extensao) {
          nomeFinal += extensao;
        }
      }

      // Caso não tenha MIME type válido, mantém o nome sem inventar extensão.
      const tipoFinal = tipoMime;

      console.log("========== PREPARAÇÃO DO ÁUDIO ==========");
      console.log("URI:", uri);
      console.log("Nome original:", nomeOriginal);
      console.log("Nome final:", nomeFinal);
      console.log("Possui extensão:", possuiExtensao);
      console.log("Extensão final:", nomeFinal.match(/\.[^.]+$/)?.[0] || "Não identificada");
      console.log("MIME Type original:", mimeType);
      console.log("MIME Type final:", tipoFinal);
      console.log("=========================================");

      if (Platform.OS === "web") {
        const resposta = await fetch(uri);

        if (!resposta.ok) {
          throw new Error("Não foi possível acessar o arquivo de áudio.");
        }

        const blob = await resposta.blob();

        if (blob.size === 0) {
          throw new Error("O arquivo de áudio está vazio.");
        }

        formData.append(
          "audio",
          blob,
          nomeFinal
        );

        console.log("Arquivo WEB:", {
          nome: nomeFinal,
          tamanho: blob.size,
          tamanhoMB: (blob.size / (1024 * 1024)).toFixed(2),
          tipo: tipoFinal,
        });

      } else {

        if (Platform.OS === "web") {
          const resposta = await fetch(uri);
          const blob = await resposta.blob();

          formData.append("audio", blob, nomeFinal);

        } else {
          // Acessa diretamente o arquivo selecionado no Android
          const arquivo = new File(uri);

          console.log("Verificação do arquivo original:", {
            existe: arquivo.exists,
            tamanho: arquivo.size,
            tipo: arquivo.type,
            uri: arquivo.uri,
          });

          if (!arquivo.exists) {
            throw new Error("Arquivo de áudio não encontrado.");
          }

          if (arquivo.size === 0) {
            throw new Error("O arquivo de áudio está vazio.");
          }

          // Define o nome no multipart sem copiar ou renomear o arquivo
          formData.append("audio", arquivo, nomeFinal);

          console.log("Arquivo preparado para envio:", {
            nome: nomeFinal,
            tamanho: arquivo.size,
            tipo: arquivo.type,
          });
        }

      }

      // DEBUG: dados da requisição
      console.log("========== ENVIO DE ÁUDIO ==========");
      console.log("URL:", `${API_URL}/relatorio/${nome}`);
      console.log("Método: POST");
      console.log("Content-Type: multipart/form-data");
      console.log("Nome enviado:", nomeFinal);
      console.log("MIME Type:", tipoFinal);
      console.log("====================================");

      const response = await (
        Platform.OS === "web" ? fetch : expoFetch
      )(
        `${API_URL}/relatorio/${nome}`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
          },
          body: formData,
        }
      );

      let resultado: any = {};

      const responseText = await response.text();

      try {
        resultado = responseText ? JSON.parse(responseText) : {};
      } catch {
        resultado = { detail: responseText };
      }

      console.log("========== RESPOSTA DA API ==========");
      console.log("Status HTTP:", response.status);
      console.log("Resposta:", JSON.stringify(resultado, null, 2));
      console.log("=====================================");

      if (!response.ok) {
        const detalhe =
          typeof resultado.detail === "string"
            ? resultado.detail
            : JSON.stringify(resultado.detail || resultado);

        throw new Error(
          `Erro HTTP ${response.status}: ${detalhe || "Erro ao processar o áudio."
          }`
        );
      }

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
      let uri: string;
      let nomeArquivo: string;
      let mimeType: string;

      if (Platform.OS === "web") {
        // WEB: mantém o DocumentPicker
        const resultado = await DocumentPicker.getDocumentAsync({
          type: "audio/*",
          copyToCacheDirectory: true,
          multiple: false,
        });

        if (resultado.canceled) return;

        const arquivo = resultado.assets[0];

        uri = arquivo.uri;
        nomeArquivo = arquivo.name;
        mimeType = arquivo.mimeType || "application/octet-stream";

      } else {
        // ANDROID / IOS: utiliza File.pickFileAsync
        const arquivo = await File.pickFileAsync(
          undefined,
          "audio/*"
        );

        if (!arquivo) return;

        uri = arquivo.uri;
        nomeArquivo = arquivo.name;
        mimeType = arquivo.type || "application/octet-stream";
      }




      const mimeParaExtensao: Record<string, string> = {
        "audio/mpeg": "mp3",
        "audio/mp3": "mp3",
        "audio/wav": "wav",
        "audio/x-wav": "wav",
        "audio/vnd.wave": "wav",
        "audio/mp4": "m4a",
        "audio/x-m4a": "m4a",
        "video/mp4": "mp4",
        "audio/ogg": "ogg",
        "application/ogg": "ogg",
        "audio/webm": "webm",
        "video/webm": "webm",
        "audio/mpeg3": "mpeg",
      };

      const extensoesPermitidas = [
        "mp3",
        "wav",
        "m4a",
        "mp4",
        "ogg",
        "webm",
        "mpeg",
      ];

      const mimeTypes: Record<string, string> = {
        mp3: "audio/mpeg",
        wav: "audio/wav",
        m4a: "audio/mp4",
        mp4: "video/mp4",
        ogg: "audio/ogg",
        webm: "audio/webm",
        mpeg: "audio/mpeg",
      };

      // Validação da extensão
      const extensaoNome = nomeArquivo
        .split(".")
        .pop()
        ?.toLowerCase();

      let extensao = extensoesPermitidas.includes(extensaoNome || "")
        ? extensaoNome
        : mimeParaExtensao[mimeType.toLowerCase()];


      console.log("========== ARQUIVO SELECIONADO ==========");
      console.log("Plataforma:", Platform.OS);
      console.log("URI:", uri);
      console.log("Nome:", nomeArquivo);
      console.log("MIME:", mimeType);
      console.log("=========================================");

      if (!extensao) {
        Alert.alert(
          "Formato inválido",
          "Selecione um arquivo 'mp3', 'wav', 'm4a','mp4', 'ogg', 'webm' ou 'mpeg'"
        );
        return;
      }


      // Corrige nomes sem extensão retornados pelo Android
      if (!nomeArquivo.toLowerCase().endsWith(`.${extensao}`)) {
        nomeArquivo = `audio_${Date.now()}.${extensao}`;
      }


      mimeType = mimeTypes[extensao];

      console.log("========== ARQUIVO SELECIONADO ==========");
      console.log("Plataforma:", Platform.OS);
      console.log("URI:", uri);
      console.log("Nome:", nomeArquivo);
      console.log("MIME:", mimeType);
      console.log("=========================================");

      await enviarAudio(
        uri,
        nomeArquivo,
        mimeType
      );

    } catch (error: any) {
      console.error("Erro ao selecionar áudio:", error);

      Alert.alert(
        "Erro",
        error.message || "Não foi possível selecionar o arquivo."
      );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>SentIA</Text>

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
        <Text style={styles.footerText}>
            v1.0.1 - Desenvolvido por Ferreira W. (illiamw)
          </Text>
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
