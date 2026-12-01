
import React, { useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

const EMOCOES = [
  "alegria",
  "tristeza",
  "medo",
  "raiva",
  "surpresa",
  "nojo",
] as const;

type Emocao = (typeof EMOCOES)[number];

interface Trecho {
  texto: string;
  sentimento: string;
  probabilidades?: Record<string, number>;
}

interface PopupTreinamentoProps {
  visible: boolean;
  onClose: () => void;
  dados: any;
}

export default function PopupTreinamento({
  visible,
  onClose,
  dados,
}: PopupTreinamentoProps) {
  const [iniciado, setIniciado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [indice, setIndice] = useState(0);
  const [concluidos, setConcluidos] = useState(0);

  // Extrai os trechos do JSON recebido pelo relatório
  const trechos: Trecho[] = useMemo(() => {
    const resultado = dados?.resultado ?? dados;

    const lista = resultado?.trechos?.trechos;

    return Array.isArray(lista) ? lista : [];
  }, [dados]);

  // Mantém os trechos ainda não classificados pelo usuário
  const [pendentes, setPendentes] = useState<Trecho[]>([]);

  React.useEffect(() => {
    if (visible) {
      setIniciado(false);
      setEnviando(false);
      setIndice(0);
      setConcluidos(0);
      setPendentes(trechos);
    }
  }, [visible, trechos]);

  const trechoAtual = pendentes[0];

  async function selecionarEmocao(emocao: Emocao) {
    if (!trechoAtual || enviando) return;

    try {
      setEnviando(true);

      const response = await fetch(`${API_URL}/sentimentos`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          texto: trechoAtual.texto,
          sentimento: emocao,
        }),
      });

      if (!response.ok) {
        const erro = await response.text();
        throw new Error(erro || "Erro ao enviar sentimento.");
      }

      // Remove o trecho somente após confirmação da API
      setPendentes((anteriores) => anteriores.slice(1));
      setConcluidos((anterior) => anterior + 1);
      setIndice((anterior) => anterior + 1);
    } catch (error) {
      console.error("Erro ao enviar sentimento:", error);

      Alert.alert(
        "Erro no treinamento",
        "Não foi possível enviar a classificação. Tente novamente."
      );
    } finally {
      setEnviando(false);
    }
  }

  function fecharPopup() {
    onClose();
  }

  const finalizado = iniciado && pendentes.length === 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={fecharPopup}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>

          {/* Cabeçalho */}
          <View style={styles.header}>
            <Text style={styles.titulo}>
              Treinamento do modelo
            </Text>

            <TouchableOpacity
              onPress={fecharPopup}
              style={styles.botaoFechar}
            >
              <Text style={styles.textoFechar}>✕</Text>
            </TouchableOpacity>
          </View>

          {!iniciado ? (
            /* TELA INICIAL */
            <View style={styles.conteudoInicial}>
              <Text style={styles.icone}>🧠</Text>

              <Text style={styles.subtitulo}>
                Ajude a melhorar o modelo de analise de sentimento
              </Text>

              <Text style={styles.descricao}>
                Revise os trechos identificados durante a sessão
                e selecione a emoção que melhor representa cada um.
                Suas classificações serão utilizadas para melhorar
                o modelo de análise de sentimentos.
              </Text>

              <Text style={styles.totalTrechos}>
                {trechos.length} trechos disponíveis
              </Text>

              <TouchableOpacity
                style={styles.botaoPrincipal}
                onPress={() => setIniciado(true)}
              >
                <Text style={styles.textoBotaoPrincipal}>
                  Ajudar a Treinar
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.botaoSecundario}
                onPress={fecharPopup}
              >
                <Text style={styles.textoBotaoSecundario}>
                  Fechar
                </Text>
              </TouchableOpacity>
            </View>
          ) : finalizado ? (
            /* TREINAMENTO CONCLUÍDO */
            <View style={styles.conteudoInicial}>
              <Text style={styles.icone}>✓</Text>

              <Text style={styles.subtitulo}>
                Obrigado pela contribuição!
              </Text>

              <Text style={styles.descricao}>
                Todas as classificações foram enviadas com sucesso.
                Sua contribuição ajudará na evolução do modelo.
              </Text>

              <Text style={styles.totalTrechos}>
                {concluidos} de {trechos.length} trechos classificados
              </Text>

              <TouchableOpacity
                style={styles.botaoPrincipal}
                onPress={fecharPopup}
              >
                <Text style={styles.textoBotaoPrincipal}>
                  Voltar ao relatório
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* TELA DE CLASSIFICAÇÃO */
            <View style={styles.conteudoTreinamento}>

              <View style={styles.progressoContainer}>
                <Text style={styles.progressoTexto}>
                  Trecho {concluidos + 1} de {trechos.length}
                </Text>

                <View style={styles.progressoFundo}>
                  <View
                    style={[
                      styles.progressoPreenchido,
                      {
                        width: `${
                          trechos.length > 0
                            ? (concluidos / trechos.length) * 100
                            : 0
                        }%`,
                      },
                    ]}
                  />
                </View>
              </View>

              <Text style={styles.instrucao}>
                Qual emoção melhor representa este trecho?
              </Text>

              <ScrollView
                style={styles.scrollTrecho}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.cardTrecho}>
                  <Text style={styles.labelTrecho}>
                    TRECHO DA TRANSCRIÇÃO
                  </Text>

                  <Text style={styles.textoTrecho}>
                    {trechoAtual?.texto}
                  </Text>
                </View>
              </ScrollView>

              <Text style={styles.labelEmocoes}>
                SELECIONE UMA EMOÇÃO
              </Text>

              <View style={styles.listaEmocoes}>
                {EMOCOES.map((emocao) => (
                  <TouchableOpacity
                    key={emocao}
                    style={[
                      styles.botaoEmocao,
                      enviando && styles.botaoDesabilitado,
                    ]}
                    disabled={enviando}
                    onPress={() => selecionarEmocao(emocao)}
                  >
                    <Text style={styles.textoEmocao}>
                      {emocao.charAt(0).toUpperCase() +
                        emocao.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {enviando && (
                <View style={styles.carregando}>
                  <ActivityIndicator
                    size="small"
                    color="#5B5BD6"
                  />
                  <Text style={styles.textoCarregando}>
                    Enviando classificação...
                  </Text>
                </View>
              )}

              <Text style={styles.rodape}>
                Após selecionar uma emoção, o próximo trecho
                será apresentado automaticamente.
              </Text>

              <TouchableOpacity
                style={styles.botaoFecharTreinamento}
                onPress={fecharPopup}
                disabled={enviando}
              >
                <Text style={styles.textoBotaoSecundario}>
                  Fechar treinamento
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
  },

  modal: {
    width: "100%",
    maxWidth: 460,
    maxHeight: "90%",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    overflow: "hidden",
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#EEEEF4",
  },

  titulo: {
    fontSize: 18,
    fontWeight: "700",
    color: "#25253D",
  },

  botaoFechar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F1F1F7",
    justifyContent: "center",
    alignItems: "center",
  },

  textoFechar: {
    fontSize: 17,
    color: "#55556B",
  },

  conteudoInicial: {
    padding: 25,
    alignItems: "center",
  },

  icone: {
    fontSize: 48,
    marginBottom: 18,
    color: "#5B5BD6",
  },

  subtitulo: {
    fontSize: 20,
    fontWeight: "700",
    color: "#25253D",
    textAlign: "center",
    marginBottom: 14,
  },

  descricao: {
    fontSize: 14,
    lineHeight: 22,
    color: "#77778C",
    textAlign: "center",
  },

  totalTrechos: {
    fontSize: 14,
    fontWeight: "600",
    color: "#5B5BD6",
    marginTop: 20,
    marginBottom: 20,
  },

  botaoPrincipal: {
    width: "100%",
    backgroundColor: "#5B5BD6",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },

  textoBotaoPrincipal: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },

  botaoSecundario: {
    padding: 14,
    marginTop: 8,
  },

  textoBotaoSecundario: {
    color: "#77778C",
    fontSize: 14,
    fontWeight: "600",
  },

  conteudoTreinamento: {
    padding: 20,
    flexShrink: 1,
  },

  progressoContainer: {
    marginBottom: 20,
  },

  progressoTexto: {
    color: "#77778C",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 9,
  },

  progressoFundo: {
    height: 7,
    backgroundColor: "#EEEEF4",
    borderRadius: 10,
    overflow: "hidden",
  },

  progressoPreenchido: {
    height: "100%",
    backgroundColor: "#5B5BD6",
    borderRadius: 10,
  },

  instrucao: {
    color: "#25253D",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 14,
  },

  scrollTrecho: {
    flexGrow: 0,
    maxHeight: 170,
  },

  cardTrecho: {
    backgroundColor: "#F5F5FB",
    padding: 17,
    borderRadius: 13,
    borderLeftWidth: 4,
    borderLeftColor: "#5B5BD6",
  },

  labelTrecho: {
    fontSize: 10,
    fontWeight: "700",
    color: "#8989A0",
    letterSpacing: 1,
    marginBottom: 10,
  },

  textoTrecho: {
    fontSize: 15,
    lineHeight: 23,
    color: "#33334A",
  },

  labelEmocoes: {
    fontSize: 11,
    fontWeight: "700",
    color: "#8989A0",
    letterSpacing: 1,
    marginTop: 20,
    marginBottom: 12,
  },

  listaEmocoes: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },

  botaoEmocao: {
    width: "31%",
    flexGrow: 1,
    backgroundColor: "#F1F0FC",
    borderWidth: 1,
    borderColor: "#E0DFFA",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },

  textoEmocao: {
    color: "#5050B8",
    fontSize: 13,
    fontWeight: "700",
  },

  botaoDesabilitado: {
    opacity: 0.5,
  },

  carregando: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
    marginTop: 15,
  },

  textoCarregando: {
    fontSize: 12,
    color: "#77778C",
  },

  rodape: {
    fontSize: 11,
    color: "#9999AA",
    textAlign: "center",
    lineHeight: 17,
    marginTop: 18,
  },

  botaoFecharTreinamento: {
    alignItems: "center",
    padding: 12,
    marginTop: 5,
  },
});
