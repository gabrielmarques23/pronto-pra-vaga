'use client';

import Image from 'next/image';
import logoProntoPraVaga from '../../public/logo-pronto-pra-vaga.png';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icone from './Icone';
import FolhaCurriculo, { type EstadoAjuste } from './FolhaCurriculo';
import PainelPerguntas from './PainelPerguntas';
import Repetidor, { type CampoInvalido } from './Repetidor';
import { limites, modelos, versaoFormulario } from '@/lib/config';
import { atualizarResposta, formularioTemDados, montarDados, normalizarPerguntas, sanitizarRespostas } from '@/lib/dados';
import { lerEventosGeracao } from '@/lib/eventos-geracao';
import { linhaVazia, validarLinhas } from '@/lib/periodo';
import { carregarFormulario, carregarModelo, limparFormulario, limparTudo, salvarFormulario, salvarModelo } from '@/lib/storage';
import type { Curriculo, DadosGeracao, Formulario, LinhaRepetidor, MetaGeracao, RespostaPergunta } from '@/lib/types';

const formularioInicial = (): Formulario => ({
  version: versaoFormulario,
  nome: '',
  email: '',
  telefone: '',
  endereco: '',
  objetivo: '',
  habilidades: '',
  formacao: '',
  diferenciais: '',
  experiencias: [linhaVazia()],
  cursos: [linhaVazia()]
});

type ErroVisivel = { titulo: string; mensagem: string; podeTentar: boolean };
type Invalido = { grupo: 'experiencias' | 'cursos'; indice: number; campo: keyof Formulario['experiencias'][number] } | null;

export default function AppCurriculo() {
  const [form, setForm] = useState<Formulario>(formularioInicial);
  const [modelo, setModelo] = useState(modelos[0].id);
  const [carregando, setCarregando] = useState(false);
  const [progresso, setProgresso] = useState<{ texto: string; detalhe: string } | null>(null);
  const [erro, setErro] = useState<ErroVisivel | null>(null);
  const [curriculo, setCurriculo] = useState<Curriculo | null>(null);
  const [meta, setMeta] = useState<MetaGeracao | null>(null);
  const [perguntas, setPerguntas] = useState<string[]>([]);
  const [respostas, setRespostas] = useState<RespostaPergunta[]>([]);
  const [ajuste, setAjuste] = useState<EstadoAjuste | null>(null);
  const [notificacao, setNotificacao] = useState('');
  const [invalido, setInvalido] = useState<Invalido>(null);
  const [rascunhoCarregado, setRascunhoCarregado] = useState(false);

  const controllerRef = useRef<AbortController | null>(null);
  const cronometroRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const avisoRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rotuloRef = useRef('');
  const inicioRef = useRef(0);
  const geracaoAtualRef = useRef(0);
  const autosaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const novoAtendimentoRef = useRef<HTMLDialogElement | null>(null);
  const cancelarNovoRef = useRef<HTMLButtonElement | null>(null);
  const ultimaAcaoRef = useRef('');
  const folhaRef = useRef<HTMLElement | null>(null);
  const erroRef = useRef<HTMLDivElement | null>(null);
  const perguntasRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // O rascunho mora no localStorage, invisível para o HTML renderizado no
    // servidor: só aqui sabemos quais foram as últimas respostas do usuário.
    const salvo = carregarFormulario();
    const modeloSalvo = carregarModelo();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sinaliza a leitura inicial do armazenamento do navegador
    setRascunhoCarregado(true);
    if (!salvo && !modeloSalvo) return;
    if (salvo) {
      setForm({
        ...salvo,
        experiencias: salvo.experiencias.length ? salvo.experiencias : [linhaVazia()],
        cursos: salvo.cursos.length ? salvo.cursos : [linhaVazia()]
      });
    }
    if (modeloSalvo && modelos.some((opcao) => opcao.id === modeloSalvo)) setModelo(modeloSalvo);
  }, []);

  useEffect(() => {
    if (!rascunhoCarregado) return;
    if (!formularioTemDados(form)) {
      limparFormulario();
      return;
    }
    const temporizador = setTimeout(() => salvarFormulario(form), 500);
    autosaveRef.current = temporizador;
    return () => clearTimeout(temporizador);
  }, [form, rascunhoCarregado]);

  useEffect(() => {
    return () => {
      if (cronometroRef.current) clearInterval(cronometroRef.current);
      if (avisoRef.current) clearTimeout(avisoRef.current);
      geracaoAtualRef.current += 1;
      controllerRef.current?.abort();
      if (autosaveRef.current) clearTimeout(autosaveRef.current);
    };
  }, []);

  function notificar(mensagem: string, duracaoMs = 4500) {
    setNotificacao(mensagem);
    if (avisoRef.current) clearTimeout(avisoRef.current);
    avisoRef.current = setTimeout(() => setNotificacao(''), duracaoMs);
  }

  function mostrarErro(titulo: string, mensagem: string, podeTentar = true) {
    setErro({ titulo, mensagem, podeTentar });
    requestAnimationFrame(() => erroRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  }

  const registrarAjuste = useCallback((estado: EstadoAjuste) => setAjuste(estado), []);

  function focoInvalido(destino: Invalido) {
    setInvalido(destino);
    if (!destino) return;
    requestAnimationFrame(() => {
      const campo = document
        .getElementById(destino.grupo)
        ?.querySelector<HTMLElement>('[data-row="' + destino.indice + '"] [data-field="' + destino.campo + '"]');
      campo?.focus();
    });
  }

  function validarDatas(): boolean {
    const experiencias = validarLinhas(form.experiencias, 'Experiência', 'da');
    if (!experiencias.ok) {
      focoInvalido({ grupo: 'experiencias', indice: experiencias.indice, campo: experiencias.campo });
      notificar(experiencias.message, 7000);
      return false;
    }
    const cursos = validarLinhas(form.cursos, 'Curso', 'do');
    if (!cursos.ok) {
      focoInvalido({ grupo: 'cursos', indice: cursos.indice, campo: cursos.campo });
      notificar(cursos.message, 7000);
      return false;
    }
    setInvalido(null);
    return true;
  }

  async function executarGeracao(dados: DadosGeracao, respostasAdicionais: RespostaPergunta[], acao: string) {
    const geracao = ++geracaoAtualRef.current;
    const controller = new AbortController();
    controllerRef.current = controller;
    ultimaAcaoRef.current = acao;
    inicioRef.current = Date.now();
    rotuloRef.current = '';
    setCarregando(true);
    setErro(null);
    setProgresso({ texto: 'Gerando currículo…', detalhe: 'Preparando a solicitação…' });
    if (acao === 'gerar') {
      setCurriculo(null);
      setMeta(null);
      setAjuste(null);
      setPerguntas([]);
    }

    const cronometro = setInterval(() => {
      if (geracao !== geracaoAtualRef.current) return;
      const segundos = Math.round((Date.now() - inicioRef.current) / 1000);
      setProgresso((atual) => (atual ? { ...atual, detalhe: (rotuloRef.current ? rotuloRef.current + ' • ' : '') + segundos + 's' } : atual));
    }, 1000);
    cronometroRef.current = cronometro;

    let concluida: { curriculo: Curriculo; meta: MetaGeracao } | null = null;
    let falha: { message: string; retryable: boolean } | null = null;

    try {
      const resposta = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dados, respostasAdicionais, model: modelo }),
        signal: controller.signal
      });

      for await (const evento of lerEventosGeracao(resposta)) {
        if (geracao !== geracaoAtualRef.current) return;
        if (evento.type === 'progresso') {
          rotuloRef.current = evento.label + ' • tentativa ' + evento.attempt + ' de ' + evento.total;
          setProgresso({
            texto: 'Gerando com ' + evento.label + '…',
            detalhe: rotuloRef.current + ' • ' + Math.round(evento.elapsedMs / 1000) + 's'
          });
        } else if (evento.type === 'concluido') {
          concluida = { curriculo: evento.curriculo, meta: evento.meta };
        } else {
          falha = { message: evento.message, retryable: evento.retryable };
        }
      }
      if (geracao !== geracaoAtualRef.current) return;

      if (!resposta.ok && !concluida) {
        falha = falha || { message: 'O servidor recusou a solicitação (' + resposta.status + '). Tente novamente.', retryable: resposta.status === 429 || resposta.status >= 500 };
      }

      if (concluida) {
        setRespostas(respostasAdicionais.slice());
        setCurriculo(concluida.curriculo);
        setMeta(concluida.meta);
        setPerguntas(normalizarPerguntas(concluida.curriculo.pontosDeAtencao));
      } else if (falha) {
        mostrarErro('Não foi possível gerar o currículo', falha.message, falha.retryable);
        notificar(falha.message, 9000);
      } else {
        mostrarErro('Não foi possível gerar o currículo', 'A conexão com o servidor foi interrompida. Tente novamente.');
      }
    } catch (error) {
      if (geracao !== geracaoAtualRef.current) return;
      if ((error as Error).name === 'AbortError') {
        notificar('Geração cancelada.');
      } else {
        console.error('Falha ao gerar o currículo:', error);
        const mensagem = (error as Error).message || 'Não foi possível gerar o currículo.';
        mostrarErro('Não foi possível gerar o currículo', mensagem);
        notificar(mensagem, 9000);
      }
    } finally {
      clearInterval(cronometro);
      if (geracao === geracaoAtualRef.current) {
        cronometroRef.current = null;
        controllerRef.current = null;
        setCarregando(false);
        setProgresso(null);
      }
    }
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (carregando) return;
    if (!validarDatas()) return;
    salvarFormulario(form);
    salvarModelo(modelo);
    setRespostas([]);
    void executarGeracao(montarDados(form), [], 'gerar');
  }

  function refinar() {
    if (carregando) return;
    if (!curriculo) {
      notificar('Gere um currículo antes de responder às perguntas.');
      return;
    }
    const formulario = document.getElementById('formCurriculo');
    if (!(formulario instanceof HTMLFormElement) || !formulario.reportValidity() || !validarDatas()) return;
    const preenchidas = sanitizarRespostas(respostas);
    if (!preenchidas.length) {
      notificar('Responda pelo menos uma pergunta para gerar novamente.');
      return;
    }
    salvarFormulario(form);
    salvarModelo(modelo);
    void executarGeracao(montarDados(form), preenchidas, 'refinar');
  }

  function tentarNovamente() {
    setErro(null);
    if (ultimaAcaoRef.current === 'refinar' && curriculo) {
      refinar();
    } else {
      const alvo = document.getElementById('formCurriculo');
      if (alvo instanceof HTMLFormElement) alvo.requestSubmit();
    }
  }

  async function copiar() {
    const conteudo = (folhaRef.current?.innerText || folhaRef.current?.textContent || '').trim();
    if (!conteudo) {
      notificar('Gere um currículo antes de copiar.');
      return;
    }
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(conteudo);
      } else {
        const auxiliar = document.createElement('textarea');
        auxiliar.value = conteudo;
        auxiliar.setAttribute('readonly', '');
        auxiliar.style.position = 'fixed';
        auxiliar.style.opacity = '0';
        document.body.appendChild(auxiliar);
        auxiliar.select();
        const copiado = document.execCommand('copy');
        document.body.removeChild(auxiliar);
        if (!copiado) throw new Error('copy failed');
      }
      notificar('Currículo copiado.');
    } catch {
      notificar('Não foi possível copiar. Selecione o texto do currículo manualmente.');
    }
  }

  function iniciarNovoAtendimento() {
    novoAtendimentoRef.current?.close();
    geracaoAtualRef.current += 1;
    controllerRef.current?.abort();
    controllerRef.current = null;
    if (cronometroRef.current) clearInterval(cronometroRef.current);
    cronometroRef.current = null;
    if (autosaveRef.current) clearTimeout(autosaveRef.current);
    autosaveRef.current = null;
    setCarregando(false);
    setProgresso(null);
    setInvalido(null);
    rotuloRef.current = '';
    inicioRef.current = 0;
    limparTudo();
    setForm(formularioInicial());
    setModelo(modelos[0].id);
    setErro(null);
    setCurriculo(null);
    setMeta(null);
    setAjuste(null);
    setPerguntas([]);
    setRespostas([]);
    ultimaAcaoRef.current = '';
    notificar('Novo atendimento iniciado. Os dados do atendimento anterior foram removidos deste navegador.');
    requestAnimationFrame(() => document.getElementById('nome')?.focus());
  }

  function solicitarNovoAtendimento() {
    if (formularioTemDados(form) || curriculo || respostas.length || carregando) {
      novoAtendimentoRef.current?.showModal();
      cancelarNovoRef.current?.focus();
    } else {
      iniciarNovoAtendimento();
    }
  }

  function responderPergunta(pergunta: string, resposta: string) {
    if (carregando) return;
    const resultado = atualizarResposta(respostas, pergunta, resposta);
    if (resultado.limiteAtingido) {
      notificar('O atendimento atingiu o limite de ' + limites.respostasHistorico + ' respostas. Revise as informações no formulário para continuar.', 9000);
      return;
    }
    if (resposta.length > limites.caracteresResposta) {
      notificar('Cada resposta pode ter até ' + limites.caracteresResposta + ' caracteres.', 7000);
    }
    setRespostas(resultado.respostas);
  }

  useEffect(() => {
    if (!curriculo) return;
    if (perguntas.length) {
      requestAnimationFrame(() => {
        perguntasRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        perguntasRef.current?.querySelector<HTMLTextAreaElement>('textarea')?.focus({ preventScroll: true });
      });
      return;
    }
    requestAnimationFrame(() => {
      folhaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      folhaRef.current?.focus({ preventScroll: true });
    });
  }, [curriculo, perguntas.length]);

  const invalidoExperiencias: CampoInvalido =
    invalido && invalido.grupo === 'experiencias' ? { indice: invalido.indice, campo: invalido.campo } : null;
  const invalidoCursos: CampoInvalido =
    invalido && invalido.grupo === 'cursos' ? { indice: invalido.indice, campo: invalido.campo } : null;

  type CamposTexto = 'nome' | 'email' | 'telefone' | 'endereco' | 'objetivo' | 'habilidades' | 'formacao' | 'diferenciais';

  function campo(chave: CamposTexto, valor: string) {
    if (carregando) return;
    setForm((atual) => ({ ...atual, [chave]: valor }));
  }

  function mudarLinhas(chave: 'experiencias' | 'cursos', linhas: LinhaRepetidor[]) {
    if (carregando) return;
    setForm((atual) => ({ ...atual, [chave]: linhas }));
    setInvalido(null);
  }

  const essenciais = [form.nome, form.telefone, form.endereco, form.objetivo];
  const preenchidos = essenciais.filter((valor) => valor.trim()).length;
  const percentual = Math.round((preenchidos / essenciais.length) * 100);

  return (
    <>
      <div className="workspace no-print">
        <a className="skip-link" href="#formCurriculo">Ir para o formulário</a>
        <header className="workspace-header">
          <a href="#inicio" className="brand" aria-label="Pronto pra Vaga, início"><span className="brand-symbol"><Image className="brand-logo" src={logoProntoPraVaga} alt="" /></span><span>pronto<span className="brand-light">pra</span>vaga<span className="brand-dot">.</span></span></a>
          <nav className="journey" aria-label="Etapas do currículo">
            <span className="journey-label">Seu próximo passo</span>
            <a href="#formCurriculo" aria-current={!curriculo ? 'step' : undefined} className={!curriculo ? 'journey-step active' : 'journey-step'}><span className="journey-number">01</span><span className="journey-name">Preencher</span><Icone nome="edit" /></a>
            <a href={curriculo ? '#resultado' : undefined} aria-disabled={!curriculo} tabIndex={curriculo ? undefined : -1} aria-current={curriculo ? 'step' : undefined} className={curriculo ? 'journey-step active' : 'journey-step'}><span className="journey-number">02</span><span className="journey-name">Revisar</span><Icone nome="document" /></a>
            <a href={curriculo ? '#resultado' : undefined} aria-disabled={!curriculo} tabIndex={curriculo ? undefined : -1} className="journey-step"><span className="journey-number">03</span><span className="journey-name">Compartilhar</span><Icone nome="arrow" /></a>
          </nav>
          <span className="header-note"><span /> Simples. Do seu jeito.</span>
        </header>
        <div className="workspace-body">
          <nav className="workspace-rail" aria-label="Navegação do formulário">
            <a href="#formCurriculo" className="rail-link rail-selected" aria-label="Dados pessoais"><Icone nome="person" /></a>
            <a href="#trajetoria" className="rail-link" aria-label="Experiências"><Icone nome="briefcase" /></a>
            <a href="#aprendizado" className="rail-link" aria-label="Formação e cursos"><Icone nome="education" /></a>
            <a href="#preparacao" className="rail-link" aria-label="Preparar currículo"><Icone nome="spark" /></a>
            <span className="rail-caption">SEU FUTURO</span>
          </nav>
          <main className="workspace-content" id="inicio">
            <section className="workspace-intro">
              <div><p className="eyebrow">UMA NOVA OPORTUNIDADE COMEÇA AQUI</p><h1>Seu currículo.<br /><span>Seu próximo passo.</span></h1><p className="intro-description">Você traz sua história. A gente ajuda a colocar no papel.</p></div>
              <div className="intro-stamp"><Icone nome="document" /><div><strong>Feito para abrir portas</strong><span>Objetivo, profissional e pronto para enviar.</span></div></div>
            </section>
            <div className="workspace-section-heading"><h2>Vamos contar sua história <span>↗</span></h2><span className="draft-note"><span /> Seu rascunho fica neste navegador</span></div>
      <div className="layout">
        <div className="editor-column">
          <form id="formCurriculo" className="form" onSubmit={enviar}>
            <section className="form-section" aria-labelledby="titulo-pessoal">
              <div className="section-heading"><span className="section-icon"><Icone nome="person" /></span><div><p className="section-kicker">01 / SOBRE VOCÊ</p><h3 id="titulo-pessoal">Prazer, seu próximo talento.</h3></div><span className="section-tag">Essencial</span></div>
              <div className="personal-grid">
            <div>
              <label className="field-label" htmlFor="nome">
                Nome completo
              </label>
              <input id="nome" className="field-input" disabled={carregando} type="text" required value={form.nome} onChange={(e) => campo('nome', e.target.value)} />
            </div>

            <div>
              <label className="field-label" htmlFor="email">
                E-mail
              </label>
              <input
                id="email"
                className="field-input"
                disabled={carregando}
                type="email"
                placeholder="seu.email@exemplo.com"
                value={form.email}
                onChange={(e) => campo('email', e.target.value)}
              />
            </div>

            <div className="field-row">
              <div>
                <label className="field-label" htmlFor="telefone">
                  Telefone (com DDD)
                </label>
                <input id="telefone" className="field-input" disabled={carregando} type="text" required value={form.telefone} onChange={(e) => campo('telefone', e.target.value)} />
              </div>
              <div>
                <label className="field-label" htmlFor="endereco">
                  Cidade/Estado
                </label>
                <input id="endereco" className="field-input" disabled={carregando} type="text" required value={form.endereco} onChange={(e) => campo('endereco', e.target.value)} />
              </div>
            </div>

              </div>
            </section>
            <section className="form-section" aria-labelledby="titulo-objetivo">
              <div className="section-heading"><span className="section-icon"><Icone nome="target" /></span><div><p className="section-kicker">02 / SEU CAMINHO</p><h3 id="titulo-objetivo">Onde você quer chegar?</h3></div></div>
            <div>
              <label className="field-label" htmlFor="objetivo">
                Qual vaga você procura?
              </label>
              <input
                id="objetivo"
                className="field-input"
                disabled={carregando}
                type="text"
                placeholder="Ex: Auxiliar de Produção, Ajudante Geral..."
                required
                value={form.objetivo}
                onChange={(e) => campo('objetivo', e.target.value)}
              />
            </div>

            <div>
              <label className="field-label" htmlFor="habilidades">
                Habilidades Práticas e Competências
              </label>
              <textarea
                id="habilidades"
                className="field-input"
                disabled={carregando}
                rows={3}
                placeholder="Ex: Solda básica, uso de ferramentas, eletricidade, organização..."
                value={form.habilidades}
                onChange={(e) => campo('habilidades', e.target.value)}
              />
              <small className="hint">Separe os itens por linha ou por vírgula.</small>
            </div>

            </section>
            <section className="form-section" id="trajetoria" aria-labelledby="titulo-trajetoria">
              <div className="section-heading"><span className="section-icon"><Icone nome="briefcase" /></span><div><p className="section-kicker">03 / SUA TRAJETÓRIA</p><h3 id="titulo-trajetoria">Toda experiência conta.</h3></div><span className="section-tag">Até 3</span></div>
            <div>
              <span className="field-label" id="experienciasLabel">
                Experiências Anteriores
              </span>
              <p className="hint">Adicione cada experiência. As datas são opcionais: informe mês e ano ou somente o ano.</p>
              <Repetidor
                id="experiencias"
                rotulo="Experiência"
                tipo="experiencia"
                max={limites.experiencias}
                linhas={form.experiencias}
                invalido={invalidoExperiencias}
                bloqueado={carregando}
                onChange={(linhas) => mudarLinhas('experiencias', linhas)}
              />
            </div>

            </section>
            <section className="form-section" id="aprendizado" aria-labelledby="titulo-aprendizado">
              <div className="section-heading"><span className="section-icon"><Icone nome="education" /></span><div><p className="section-kicker">04 / SEU APRENDIZADO</p><h3 id="titulo-aprendizado">Conhecimento que faz diferença.</h3></div></div>
            <div>
              <label className="field-label" htmlFor="formacao">
                Escolaridade
              </label>
              <input
                id="formacao"
                className="field-input"
                disabled={carregando}
                type="text"
                placeholder="Ex: Ensino Médio Completo"
                value={form.formacao}
                onChange={(e) => campo('formacao', e.target.value)}
              />
            </div>

            <div>
              <span className="field-label" id="cursosLabel">
                Cursos e Certificações
              </span>
              <p className="hint">Adicione cada curso ou certificação. As datas são opcionais: informe mês e ano ou somente o ano.</p>
              <Repetidor
                id="cursos"
                rotulo="Curso"
                tipo="curso"
                max={limites.cursos}
                linhas={form.cursos}
                invalido={invalidoCursos}
                bloqueado={carregando}
                onChange={(linhas) => mudarLinhas('cursos', linhas)}
              />
            </div>

            </section>
            <section className="form-section" id="preparacao" aria-labelledby="titulo-preparacao">
              <div className="section-heading"><span className="section-icon"><Icone nome="spark" /></span><div><p className="section-kicker">05 / ÚLTIMOS DETALHES</p><h3 id="titulo-preparacao">Seu diferencial, em destaque.</h3></div></div>
            <div>
              <label className="field-label" htmlFor="diferenciais">
                O que mais precisamos saber?
              </label>
              <input
                id="diferenciais"
                className="field-input"
                disabled={carregando}
                type="text"
                placeholder="Ex: Disponibilidade de horário, transporte próprio..."
                value={form.diferenciais}
                onChange={(e) => campo('diferenciais', e.target.value)}
              />
              <small className="hint">
                Inclua informações como disponibilidade de horário ou transporte próprio. Separe os itens por vírgula.
              </small>
            </div>

            <div>
              <label className="field-label" htmlFor="modelo">
                Modelo de IA
              </label>
              <select id="modelo" className="field-input" disabled={carregando} value={modelo} onChange={(e) => setModelo(e.target.value)}>
                {modelos.map((opcao) => (
                  <option key={opcao.id} value={opcao.id}>
                    {opcao.label}
                  </option>
                ))}
              </select>
              <small className="hint">
                O modelo rápido responde em poucos segundos. Se ele falhar ou demorar, o app tenta outro automaticamente.
              </small>
            </div>

            <button type="submit" className="btn btn-primary" disabled={carregando}>
              <span>{carregando ? 'Gerando currículo...' : 'Criar meu currículo'}</span><Icone nome="arrow" />
            </button>
            <button type="button" className="btn btn-outline" onClick={solicitarNovoAtendimento}>
              Novo atendimento
            </button>
            </section>
          </form>
      <div className="refinement-container no-print" ref={perguntasRef}>
        <PainelPerguntas
          perguntas={perguntas}
          respostas={respostas}
          bloqueado={carregando}
          onResposta={responderPergunta}
          onRefinar={refinar}
          onManter={() => {
            setPerguntas([]);
            notificar('Currículo mantido como estava.');
          }}
        />
      </div>
        </div>

        <div className="sidebar">
          <div className="summary-card">
            <div className="summary-top"><span>SEU CURRÍCULO</span><span className="summary-logo"><Image src={logoProntoPraVaga} alt="Pronto pra Vaga" /></span></div>
            <h2>Uma página.<br />Muitas possibilidades.</h2>
            <p className="summary-description">Sua experiência merece uma boa apresentação.</p>
            <div className="paper-stage" aria-hidden="true"><div className="paper-shadow" /><div className="paper-preview"><div className="paper-name">{form.nome.trim() || 'Seu nome aqui'}</div><div className="paper-contact" /><div className="paper-rule" /><div className="paper-title">{form.objetivo.trim() || 'Seu próximo objetivo'}</div><div className="paper-line" /><div className="paper-line short" /><div className="paper-label">EXPERIÊNCIA PROFISSIONAL</div><div className="paper-line" /><div className="paper-line" /><div className="paper-line short" /><div className="paper-label">HABILIDADES E FORMAÇÃO</div><div className="paper-line" /><div className="paper-line short" /></div><span className="paper-badge">Formato A4 <Icone nome="check" /></span></div>
            <div className="summary-progress"><div><span>Dados essenciais</span><strong>{preenchidos} de 4</strong></div><progress max="100" value={percentual} aria-label="Preenchimento dos dados essenciais" /></div>
            <ul className="summary-checklist">{[['Seu nome', form.nome], ['Telefone para contato', form.telefone], ['Cidade e estado', form.endereco], ['Vaga pretendida', form.objetivo]].map(([rotulo, valor]) => <li key={rotulo} className={valor.trim() ? 'complete' : ''}><span className="check-circle">{valor.trim() ? <Icone nome="check" /> : null}</span>{rotulo}</li>)}</ul>
            <div className="summary-bottom"><Icone nome="lock" /><span>Sem cadastro. Você no controle.</span></div>
          </div>
          <div className="panel-help"><span className="tip-icon"><Icone nome="spark" /></span><h3>Seu jeito de fazer conta.</h3><p>Conte o que você fazia no dia a dia. A IA ajuda a organizar suas palavras, valorizando o que você já sabe.</p><span className="tip-footnote">Sua história, sem inventar informações.</span></div>

          {erro ? (
            <div ref={erroRef} className="alert alert-error" role="alert">
              <p className="alert-title">{erro.titulo}</p>
              <p className="alert-message">{erro.mensagem}</p>
              <div className="alert-actions">
                {erro.podeTentar ? (
                  <button type="button" className="btn btn-danger btn-sm" onClick={tentarNovamente}>
                    Tentar novamente
                  </button>
                ) : null}
                <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setErro(null)}>
                  Fechar
                </button>
              </div>
            </div>
          ) : null}

          {carregando && progresso ? (
            <div className="panel-progress">
              <div className="progress-row">
                <span className="spinner" aria-hidden="true" />
                <div>
                  <p className="progress-title" role="status" aria-live="polite">
                    {progresso.texto}
                  </p>
                  <p className="progress-detail">{progresso.detalhe}</p>
                </div>
              </div>
            </div>
          ) : null}

          {carregando ? (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                setProgresso((atual) => (atual ? { ...atual, texto: 'Cancelando…' } : atual));
                controllerRef.current?.abort();
              }}
            >
              Cancelar geração
            </button>
          ) : null}

          {curriculo ? (
            <div className="actions">
              <button type="button" className="btn btn-success" onClick={() => window.print()}>
                Imprimir / Salvar em PDF
              </button>
              <button type="button" className="btn btn-neutral" onClick={() => void copiar()}>
                Copiar como texto
              </button>
              <p className={ajuste?.clase || 'status'} aria-live="polite">
                {ajuste?.texto || ''}
              </p>
              {meta ? (
                <p className="info">
                  Gerado com {meta.label}
                  {meta.fallback ? ' (modelo reserva)' : ''} em {(meta.elapsedMs / 1000).toFixed(1)}s.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
          </main>
        </div>
      </div>



      {curriculo ? <div id="resultado"><FolhaCurriculo curriculo={curriculo} folhaRef={folhaRef} onAjuste={registrarAjuste} /></div> : null}

      <div className="workspace workspace-footer-shell no-print">
      <footer className="workspace-footer"><span className="footer-brand">pronto pra vaga.</span><span className="footer-slogan">Menos barreiras. Mais oportunidades.</span><span className="footer-credit">Desenvolvido pelo Time de Tecnologia - Departamento de Governo e Planejamento</span></footer>
      </div>

      <dialog className="novo-atendimento-dialog no-print" ref={novoAtendimentoRef} aria-labelledby="novo-atendimento-titulo" aria-describedby="novo-atendimento-descricao">
        <h2 id="novo-atendimento-titulo">Iniciar novo atendimento?</h2>
        <p id="novo-atendimento-descricao">Os dados preenchidos, as respostas e o currículo deste atendimento serão removidos. Essa ação não pode ser desfeita.</p>
        <div className="field-actions">
          <button type="button" className="btn btn-outline" ref={cancelarNovoRef} onClick={() => novoAtendimentoRef.current?.close()}>Continuar atendimento atual</button>
          <button type="button" className="btn btn-primary" onClick={iniciarNovoAtendimento}>Iniciar novo atendimento</button>
        </div>
      </dialog>

      <div className={'notificacao' + (notificacao ? ' visivel' : '')} role="status" aria-live="polite" aria-atomic="true">
        {notificacao}
      </div>
    </>
  );
}
