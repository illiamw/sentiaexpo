import * as FileSystem from "expo-file-system/legacy";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import PopupTreinamento from "../component/PopupTreinamento";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

interface ArquivoStatus {
  criado: boolean;
  caminho: string;
  tamanho_bytes: number;
}

interface RelatorioStatus {
  id_sessao: string;
  paciente: string;
  status: string;
  progresso: {
    etapas_concluidas: number;
    total_etapas: number;
    percentual: number;
  };
  arquivos_criados: boolean;
  arquivos: {
    transcricao: ArquivoStatus;
    classificacao: ArquivoStatus;
    relatorio_pdf: ArquivoStatus;
  };
  erro: string | null;
  criado_em: string;
  finalizado_em: string | null;
  resultado: unknown;
}

export default function RelatorioScreen() {
  const params = useLocalSearchParams<{
    nome_paciente?: string;
    id_sessao?: string;
    resposta?: string;
  }>();
  const [dadosRelatorio, setDadosRelatorio] =
  useState<RelatorioStatus | null>(null);
    const [popupTreinamento, setPopupTreinamento] = useState(false);
    const [dados, setDados] = useState<RelatorioStatus | null>(null);
    const [carregando, setCarregando] = useState(true);
    const [erroConsulta, setErroConsulta] = useState<string | null>(null);
    const [baixando, setBaixando] = useState(false);

    

  const respostaInicial = useMemo(() => {
    try {
      return params.resposta ? JSON.parse(params.resposta) : {};
    } catch {
      return {};
    }
  }, [params.resposta]);

  const idSessao =
    params.id_sessao ||
    respostaInicial.id_sessao ||
    respostaInicial.id ||
    respostaInicial.session_id ||
    "";

  

  const consultarStatus = useCallback(async () => {
  if (!idSessao) {
    setErroConsulta("ID da sessão não informado.");
    setCarregando(false);
    return;
  }

  try {
    const response = await fetch(
      `${API_URL}/relatorio/${encodeURIComponent(idSessao)}/status`
    );

    if (!response.ok) {
      throw new Error(`Erro HTTP ${response.status}`);
    }

    const json: RelatorioStatus = await response.json();

    setDados(json);
    setErroConsulta(null);

    // Dados completos do relatório
    setDadosRelatorio(json);

    if (json.status === "concluido" || json.status === "erro") {
      setCarregando(false);
    }

  } catch (error) {
    console.error("Erro ao consultar status:", error);
    setErroConsulta("Não foi possível consultar o processamento.");
    setCarregando(false);
  }
}, [idSessao]);

  useEffect(() => {
  if (dados?.status === "concluido") return;

  consultarStatus();

  const intervalo = setInterval(() => {
    consultarStatus();
  }, 3000);

  return () => clearInterval(intervalo);
}, [consultarStatus, dados?.status]);

  const baixarPDF = async () => {
    if (!idSessao) return;

    setBaixando(true);

    try {
      const url = `${API_URL}/relatorios/${encodeURIComponent(idSessao)}`;

      if (Platform.OS === "web") {
        const response = await fetch(url);

        if (!response.ok) {
          throw new Error(`Erro ao baixar PDF: HTTP ${response.status}`);
        }

        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = `sumarizacao_${idSessao}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(blobUrl);
      } else {
        const caminhoLocal =
          `${FileSystem.cacheDirectory}sumarizacao_${idSessao}.pdf`;

        const resultado = await FileSystem.downloadAsync(
          url,
          caminhoLocal
        );

        if (resultado.status !== 200) {
          throw new Error(`Erro HTTP ${resultado.status}`);
        }

        const compartilhamentoDisponivel =
          await Sharing.isAvailableAsync();

        if (compartilhamentoDisponivel) {
          await Sharing.shareAsync(resultado.uri, {
            mimeType: "application/pdf",
            dialogTitle: "Sumarização da sessão",
            UTI: "com.adobe.pdf",
          });
        } else {
          Alert.alert(
            "Download concluído",
            `PDF salvo em: ${resultado.uri}`
          );
        }
      }
    } catch (error) {
      console.error("Erro ao baixar PDF:", error);
      Alert.alert(
        "Erro",
        "Não foi possível baixar o PDF da sumarização."
      );
    } finally {
      setBaixando(false);
    }
  };

  const percentual = Math.min(
    100,
    Math.max(0, dados?.progresso?.percentual ?? 0)
  );

  const etapas = [
    {
      titulo: "Transcrição",
      descricao: "Transcrição do áudio da sessão",
      arquivo: dados?.arquivos?.transcricao,
    },
    {
      titulo: "Análise de Sentimento",
      descricao: "Classificação emocional dos trechos",
      arquivo: dados?.arquivos?.classificacao,
    },
    {
      titulo: "Sumarização",
      descricao: "Geração do relatório em PDF",
      arquivo: dados?.arquivos?.relatorio_pdf,
    },
  ];

    const router = useRouter();

    const [agora, setAgora] = useState(Date.now());

    const concluido = dados?.status === "concluido";
    const falhou = dados?.status === "erro";
    const finalizado = concluido || falhou;

    // Atualiza o relógio a cada segundo enquanto estiver processando
    useEffect(() => {
    if (finalizado) return;

    const intervalo = setInterval(() => {
        setAgora(Date.now());
    }, 1000);

    return () => clearInterval(intervalo);
    }, [finalizado]);

    const inicio = dados?.criado_em
    ? new Date(dados.criado_em).getTime()
    : agora;

    const fim = finalizado
    ? (dados?.finalizado_em
        ? new Date(dados.finalizado_em).getTime()
        : agora)
    : agora;

    const segundosDecorridos = Math.max(
    0,
    Math.floor((fim - inicio) / 1000)
    );

    const formatarTempo = (segundos: number) => {
    const horas = Math.floor(segundos / 3600);
    const minutos = Math.floor((segundos % 3600) / 60);
    const segundosRestantes = segundos % 60;

    return [
        String(horas).padStart(2, "0"),
        String(minutos).padStart(2, "0"),
        String(segundosRestantes).padStart(2, "0"),
    ].join(":");
    };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Relatório da sessão</Text>
        <Text style={styles.headerSubtitle}>
          Acompanhe o processamento da sessão terapêutica
        </Text>
      </View>

      <View style={styles.patientCard}>
        <Text style={styles.label}>PACIENTE</Text>
        <Text style={styles.patientName}>
          {dados?.paciente || params.nome_paciente || "Paciente"}
        </Text>

        <View style={styles.idContainer}>
          <Text style={styles.label}>ID DA SESSÃO</Text>
          <Text style={styles.sessionId}>{idSessao || "Não informado"}</Text>
        </View>
      </View>

      <View style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <Text style={styles.sectionTitle}>Progresso do processamento</Text>
          <Text style={styles.percentage}>{percentual.toFixed(0)}%</Text>
        </View>

        <View style={styles.progressBackground}>
          <View
            style={[
              styles.progressFill,
              { width: `${percentual}%` },
            ]}
          />
        </View>

        <View style={styles.progressFooter}>
          <Text style={styles.progressText}>
            {dados
              ? `${dados.progresso.etapas_concluidas} de ${dados.progresso.total_etapas} etapas concluídas`
              : "Aguardando processamento..."}
          </Text>

          <View
            style={[
              styles.statusBadge,
              concluido && styles.statusSuccess,
              falhou && styles.statusError,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                concluido && styles.statusSuccessText,
                falhou && styles.statusErrorText,
              ]}
            >
              {concluido
                ? "Concluído"
                : falhou
                ? "Erro"
                : "Processando"}
            </Text>
          </View>
        </View>

        <View style={styles.elapsedContainer}>
            <Text style={styles.elapsedLabel}>
                TEMPO DECORRIDO
            </Text>

            <Text style={styles.elapsedValue}>
                {formatarTempo(segundosDecorridos)}
            </Text>
        </View>
      </View>

      <View style={styles.filesCard}>
        <Text style={styles.sectionTitle}>Arquivos da sessão</Text>
        <Text style={styles.sectionSubtitle}>
          Os arquivos serão disponibilizados conforme o processamento avançar.
        </Text>

        {etapas.map((etapa, index) => {
          const criado = etapa.arquivo?.criado === true;

          return (
            <View
              key={etapa.titulo}
              style={[
                styles.fileItem,
                criado && styles.fileItemCompleted,
              ]}
            >
              <View
                style={[
                  styles.fileIcon,
                  criado && styles.fileIconCompleted,
                ]}
              >
                <Text style={styles.fileIconText}>
                  {criado ? "✓" : "○"}
                </Text>
              </View>

              <View style={styles.fileInfo}>
                <Text
                  style={[
                    styles.fileTitle,
                    criado && styles.fileTitleCompleted,
                  ]}
                >
                  {etapa.titulo}
                </Text>

                <Text style={styles.fileDescription}>
                  {etapa.descricao}
                </Text>

                <Text
                  style={[
                    styles.fileStatus,
                    criado && styles.fileStatusCompleted,
                  ]}
                >
                  {criado
                    ? `Disponível • ${etapa.arquivo?.tamanho_bytes ?? 0} bytes`
                    : "Aguardando geração"}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      {carregando && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#2563EB" />
          <Text style={styles.loadingText}>
            Consultando processamento...
          </Text>
        </View>
      )}

      {erroConsulta && (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{erroConsulta}</Text>
          <Pressable onPress={consultarStatus}>
            <Text style={styles.retryText}>Tentar novamente</Text>
          </Pressable>
        </View>
      )}

      {falhou && (
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>
            Falha no processamento
          </Text>
          <Text style={styles.errorText}>
            {dados?.erro || "Ocorreu um erro ao gerar o relatório."}
          </Text>
        </View>
      )}

      {concluido && (
        <View style={styles.downloadCard}>
          <Text style={styles.downloadTitle}>
            Relatório disponível!
          </Text>
          <Text style={styles.downloadDescription}>
            A sumarização da sessão foi gerada com sucesso.
          </Text>

          <Pressable
            style={[
              styles.downloadButton,
              baixando && styles.buttonDisabled,
            ]}
            onPress={() => {
              baixarPDF();
              setPopupTreinamento(true);
            }}
            disabled={baixando}
          >
            {baixando ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.downloadButtonText}>
                Baixar PDF da sumarização
              </Text>
            )}
          </Pressable>
        </View>
      )}
      <Pressable
        style={styles.newSessionButton}
        onPress={() => router.replace("/")}
        >
        <Text style={styles.newSessionButtonText}>
            + Iniciar nova sessão
        </Text>
        </Pressable>

      <PopupTreinamento
        visible={popupTreinamento}
        onClose={() => setPopupTreinamento(false)}
        dados={dadosRelatorio}
        />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
    container: {
  flex: 1,
  width: "100%",
  maxWidth: 768,
  alignSelf: "center",
  backgroundColor: "#F7F9FC",
},

content: {
  flexGrow: 1,
  width: "100%",
  paddingHorizontal: 25,
  paddingTop: 35,
  paddingBottom: 35,
  alignItems: "center",
},
  header: {
    marginBottom: 24,
    marginTop: 20,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "700",
    color: "#172033",
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#778196",
    marginTop: 6,
  },
  patientCard: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
    color: "#929BAA",
    letterSpacing: 1,
  },
  patientName: {
    fontSize: 23,
    fontWeight: "700",
    color: "#172033",
    marginTop: 5,
  },
  idContainer: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#EDF0F4",
  },
  sessionId: {
    fontSize: 13,
    color: "#475569",
    marginTop: 5,
  },
  progressCard: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#172033",
  },
  percentage: {
    fontSize: 22,
    fontWeight: "700",
    color: "#2563EB",
  },
  progressBackground: {
    height: 10,
    backgroundColor: "#E8ECF2",
    borderRadius: 10,
    overflow: "hidden",
    marginTop: 18,
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#2563EB",
    borderRadius: 10,
  },
  progressFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
    gap: 8,
  },
  progressText: {
    fontSize: 12,
    color: "#778196",
    flex: 1,
  },
  statusBadge: {
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusSuccess: {
    backgroundColor: "#DCFCE7",
  },
  statusError: {
    backgroundColor: "#FEE2E2",
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1D4ED8",
  },
  statusSuccessText: {
    color: "#15803D",
  },
  statusErrorText: {
    color: "#B91C1C",
  },
  filesCard: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
  },
  sectionSubtitle: {
    color: "#929BAA",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
    marginBottom: 12,
  },
  fileItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 12,
    marginTop: 8,
    backgroundColor: "#F4F5F7",
    borderRadius: 12,
    opacity: 0.48,
  },
  fileItemCompleted: {
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    opacity: 1,
  },
  fileIcon: {
    width: 38,
    height: 38,
    borderRadius: 20,
    backgroundColor: "#E1E5EB",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  fileIconCompleted: {
    backgroundColor: "#DCFCE7",
  },
  fileIconText: {
    fontSize: 20,
    fontWeight: "700",
    color: "#16A34A",
  },
  fileInfo: {
    flex: 1,
  },
  fileTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#475569",
  },
  fileTitleCompleted: {
    color: "#15803D",
  },
  fileDescription: {
    fontSize: 12,
    color: "#929BAA",
    marginTop: 3,
  },
  fileStatus: {
    fontSize: 11,
    color: "#929BAA",
    marginTop: 6,
  },
  fileStatusCompleted: {
    color: "#16A34A",
    fontWeight: "600",
  },
  loadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 20,
  },
  loadingText: {
    fontSize: 12,
    color: "#778196",
  },
  errorCard: {
    backgroundColor: "#FEF2F2",
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  errorTitle: {
    color: "#B91C1C",
    fontWeight: "700",
    marginBottom: 5,
  },
  errorText: {
    color: "#B91C1C",
    fontSize: 13,
  },
  retryText: {
    color: "#2563EB",
    fontWeight: "700",
    marginTop: 10,
  },
  downloadCard: {
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: 16,
    padding: 20,
    marginTop: 18,
  },
  downloadTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#15803D",
  },
  downloadDescription: {
    fontSize: 13,
    color: "#4B6B55",
    marginTop: 6,
    marginBottom: 18,
  },
  downloadButton: {
    backgroundColor: "#16A34A",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  downloadButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  elapsedContainer: {
  marginTop: 18,
  paddingTop: 15,
  borderTopWidth: 1,
  borderTopColor: "#EDF0F4",
  flexDirection: "row",
  justifyContent: "space-between",
  alignItems: "center",
},

elapsedLabel: {
  fontSize: 11,
  fontWeight: "700",
  color: "#929BAA",
  letterSpacing: 1,
},

elapsedValue: {
  fontSize: 18,
  fontWeight: "700",
  color: "#475569",
  fontVariant: ["tabular-nums"],
},

newSessionButton: {
  backgroundColor: "#FFFFFF",
  borderWidth: 1,
  borderColor: "#2563EB",
  padding: 16,
  borderRadius: 12,
  alignItems: "center",
  marginTop: 20,
},

newSessionButtonText: {
  color: "#2563EB",
  fontSize: 14,
  fontWeight: "700",
},
});
