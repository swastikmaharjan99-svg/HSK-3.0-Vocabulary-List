import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { QueueStrategy, TextToSpeech } from '@capacitor-community/text-to-speech';
import {
  deleteReaderBook,
  extractReaderBook,
  listReaderBooks,
  loadReaderBookPages,
  loadReaderPageIndex,
  loadSavedReaderWordStatuses,
  READER_WORD_STATUS_STORAGE_KEY,
  saveReaderBook,
  saveReaderPageIndex,
  segmentReaderText,
} from './reader.js';

const LEVELS = ['1', '2', '3', '4', '5', '6', '7-9'];
const QUESTIONS_PER_QUIZ = 10;
const SENTENCES_PER_PAGE = 40;
const HISTORY_PAGE_SIZE = 40;
const RECOGNITION_STREAK = 3;
const KNOWLEDGE_STORAGE_KEY = 'wordwise-knowledge-v1';
const LEVEL_CYCLES_STORAGE_KEY = 'wordwise-level-cycles-v1';
const PINYIN_STORAGE_KEY = 'wordwise-show-pinyin-v1';
const EXAMPLE_WORDS = {
  我: { pinyin: 'wǒ', meaning: 'I; me', usage: 'Subject — identifies the speaker.' },
  你: { pinyin: 'nǐ', meaning: 'you', usage: 'Subject — addresses the listener.' },
  他: { pinyin: 'tā', meaning: 'he; him', usage: 'Subject — identifies the person in the story.' },
  我们: { pinyin: 'wǒmen', meaning: 'we; us', usage: 'Subject — includes the speaker and listener.' },
  先: { pinyin: 'xiān', meaning: 'first; before anything else', usage: 'Adverb — says which action happens first.' },
  一会儿: { pinyin: 'yíhuìr', meaning: 'in a little while', usage: 'Time expression — says when the speaker will return.' },
  再: { pinyin: 'zài', meaning: 'then; again; later', usage: 'Adverb — places the next action after this one.' },
  来: { pinyin: 'lái', meaning: 'to come', usage: 'Verb — describes moving toward the speaker.' },
  找: { pinyin: 'zhǎo', meaning: 'to look for; to find', usage: 'Verb — says what the speaker will do.' },
  在: { pinyin: 'zài', meaning: 'at; in', usage: 'Shows the place where someone is waiting.' },
  这儿: { pinyin: 'zhèr', meaning: 'here', usage: 'Place word — points to where the speaker is.' },
  等: { pinyin: 'děng', meaning: 'to wait', usage: 'Verb — describes waiting for someone.' },
  昨天: { pinyin: 'zuótiān', meaning: 'yesterday', usage: 'Time expression — places the action in the past.' },
  试着: { pinyin: 'shìzhe', meaning: 'to try to do something', usage: 'Introduces an attempt at the following action.' },
  今天: { pinyin: 'jīntiān', meaning: 'today', usage: 'Time expression — places the action today.' },
  想: { pinyin: 'xiǎng', meaning: 'to want to; to think', usage: 'Modal verb — expresses what the speaker wants to do.' },
  一次: { pinyin: 'yícì', meaning: 'once; one time', usage: 'Counts one attempt.' },
  会: { pinyin: 'huì', meaning: 'can; know how to', usage: 'Modal verb — asks whether someone can do something.' },
  可以: { pinyin: 'kěyǐ', meaning: 'can; may; to be able to', usage: 'Modal verb — says an action is possible.' },
  不: { pinyin: 'bù', meaning: 'not; no', usage: 'Negates the following description.' },
  太: { pinyin: 'tài', meaning: 'too; very', usage: 'Adverb — describes how much he talks.' },
  爱: { pinyin: 'ài', meaning: 'to like; to love', usage: 'Verb — describes whether he likes talking.' },
  但是: { pinyin: 'dànshì', meaning: 'but; however', usage: 'Connects two contrasting ideas.' },
  人: { pinyin: 'rén', meaning: 'person; people', usage: 'Noun — describes what kind of person he is.' },
  好: { pinyin: 'hǎo', meaning: 'good; well', usage: 'Adjective — describes the person.' },
  孩子: { pinyin: 'háizi', meaning: 'child; children', usage: 'Subject — identifies who can speak.' },
  大家: { pinyin: 'dàjiā', meaning: 'everyone', usage: 'Subject — refers to all the people.' },
  都: { pinyin: 'dōu', meaning: 'all; both', usage: 'Adverb — applies the description to everyone.' },
  高兴: { pinyin: 'gāoxìng', meaning: 'happy; glad', usage: 'Adjective — describes how everyone feels.' },
  让: { pinyin: 'ràng', meaning: 'to let; to ask someone to', usage: 'Verb — introduces what the teacher asks the class to do.' },
  轮流: { pinyin: 'lúnliú', meaning: 'in turn; one after another', usage: 'Adverb — says how the students take turns speaking.' },
  每个人: { pinyin: 'měi ge rén', meaning: 'everyone; each person', usage: 'Subject — refers to each person in the group.' },
  能: { pinyin: 'néng', meaning: 'can; to be able to', usage: 'Modal verb — says the listeners are able to hear.' },
  听见: { pinyin: 'tīngjiàn', meaning: 'to hear; to hear clearly', usage: 'Verb — describes what everyone can do.' },
  帮: { pinyin: 'bāng', meaning: 'to help', usage: 'Verb — offers help.' },
  说: { pinyin: 'shuō', meaning: 'to say; to speak', usage: 'Verb — introduces what someone said.' },
  要: { pinyin: 'yào', meaning: 'to want; will; going to', usage: 'Shows what the person plans to do.' },
  陪: { pinyin: 'péi', meaning: 'to accompany', usage: 'Verb — says the speaker will go along with someone.' },
  去: { pinyin: 'qù', meaning: 'to go', usage: 'Verb — describes moving away to another place.' },
  把: { pinyin: 'bǎ', meaning: '把 construction marker', usage: 'Introduces the object being moved or acted on.' },
  放在: { pinyin: 'fàng zài', meaning: 'to put at; to place on', usage: 'Verb phrase — says where the object was placed.' },
  桌上: { pinyin: 'zhuō shàng', meaning: 'on the table', usage: 'Place phrase — tells where the object was put.' },
  了: { pinyin: 'le', meaning: 'completed-action particle', usage: 'Marks the action as completed.' },
  等一下: { pinyin: 'děng yíxià', meaning: 'in a moment; wait a moment', usage: 'Time phrase — says when to pick something up.' },
  记得: { pinyin: 'jìde', meaning: 'to remember to', usage: 'Verb — reminds the listener about an action.' },
  拿: { pinyin: 'ná', meaning: 'to take; to pick up', usage: 'Verb — says what the listener should do.' },
  遇到: { pinyin: 'yùdào', meaning: 'to encounter; to come across', usage: 'Verb — describes something happening to the speaker.' },
  一件: { pinyin: 'yí jiàn', meaning: 'one (thing or event)', usage: 'Measure phrase — counts an event or matter.' },
  跟: { pinyin: 'gēn', meaning: 'with; related to', usage: 'Connects the topic to the related matter.' },
  有关: { pinyin: 'yǒuguān', meaning: 'to be related to', usage: 'Says the matter has a connection to the target.' },
  的: { pinyin: 'de', meaning: 'descriptive particle', usage: 'Connects a description to the noun that follows.' },
  事: { pinyin: 'shì', meaning: 'matter; event', usage: 'Noun — identifies what happened.' },
  晚上: { pinyin: 'wǎnshang', meaning: 'evening; tonight', usage: 'Time expression — says when the story will be told.' },
  讲给: { pinyin: 'jiǎng gěi', meaning: 'to tell to; to explain to', usage: 'Verb phrase — introduces the listener of the story.' },
  听: { pinyin: 'tīng', meaning: 'to listen; to hear', usage: 'Verb — says how the listener receives the story.' },
  对: { pinyin: 'duì', meaning: 'about; toward', usage: 'Marks the topic someone is interested in.' },
  感兴趣: { pinyin: 'gǎn xìngqù', meaning: 'to be interested in', usage: 'Verb phrase — describes interest in the topic.' },
  吗: { pinyin: 'ma', meaning: 'yes-no question particle', usage: 'Turns the sentence into a question.' },
  多: { pinyin: 'duō', meaning: 'more; a lot', usage: 'Adverb — asks to say more about the topic.' },
  一点: { pinyin: 'yìdiǎn', meaning: 'a little; a bit', usage: 'Measure phrase — softens the request.' },
  聊聊: { pinyin: 'liáoliao', meaning: 'to chat about', usage: 'Verb — suggests a relaxed conversation.' },
  决定: { pinyin: 'juédìng', meaning: 'to decide', usage: 'Verb — describes choosing what to do.' },
  下一步: { pinyin: 'xià yíbù', meaning: 'the next step', usage: 'Noun phrase — says what happens after the conversation.' },
  这家店: { pinyin: 'zhè jiā diàn', meaning: 'this shop; this restaurant', usage: 'Topic — identifies the place being discussed.' },
  怎么样: { pinyin: 'zěnmeyàng', meaning: 'how; what do you think', usage: 'Question phrase — asks for the listener’s opinion.' },
  觉得: { pinyin: 'juéde', meaning: 'to feel; to think', usage: 'Verb — introduces an opinion.' },
  挺: { pinyin: 'tǐng', meaning: 'quite; rather', usage: 'Adverb — adds emphasis to the description.' },
  下次: { pinyin: 'xiàcì', meaning: 'next time', usage: 'Time expression — refers to a future visit.' },
  还: { pinyin: 'hái', meaning: 'still; also; again', usage: 'Adverb — asks whether they will return again.' },
  外面: { pinyin: 'wàimiàn', meaning: 'outside', usage: 'Place word — describes the weather outdoors.' },
  很: { pinyin: 'hěn', meaning: 'very; quite', usage: 'Adverb — links the subject to its description.' },
  出去: { pinyin: 'chūqù', meaning: 'to go out', usage: 'Verb — describes leaving to spend time outside.' },
  走走: { pinyin: 'zǒuzou', meaning: 'to take a walk', usage: 'Verb — suggests a relaxed walk.' },
  吧: { pinyin: 'ba', meaning: 'suggestion particle', usage: 'Softens a suggestion.' },
  别: { pinyin: 'bié', meaning: 'do not; don’t', usage: 'Negative command — tells someone not to worry.' },
  担心: { pinyin: 'dānxīn', meaning: 'to worry; to be concerned', usage: 'Verb — names the feeling the speaker discourages.' },
  事情: { pinyin: 'shìqing', meaning: 'matter; situation', usage: 'Noun — identifies the situation being discussed.' },
  没: { pinyin: 'méi', meaning: 'not; have not', usage: 'Negates the description.' },
  那么: { pinyin: 'nàme', meaning: 'so; that', usage: 'Adverb — indicates the degree of the description.' },
  这个办法: { pinyin: 'zhège bànfǎ', meaning: 'this idea; this method', usage: 'Topic — identifies the plan being discussed.' },
  听起来: { pinyin: 'tīng qǐlái', meaning: 'to sound; to seem', usage: 'Introduces an impression of the idea.' },
  试试看: { pinyin: 'shìshi kàn', meaning: 'to give it a try', usage: 'Verb phrase — suggests testing the idea.' },
  如果: { pinyin: 'rúguǒ', meaning: 'if', usage: 'Introduces a possible situation.' },
  不知道: { pinyin: 'bù zhīdào', meaning: 'not know; be unsure', usage: 'Verb phrase — describes not knowing something.' },
  怎么用: { pinyin: 'zěnme yòng', meaning: 'how to use', usage: 'Question phrase — asks about a word’s use.' },
  解释: { pinyin: 'jiěshì', meaning: 'to explain', usage: 'Verb — describes making the meaning clear.' },
  次: { pinyin: 'cì', meaning: 'time; occurrence', usage: 'Measure word — counts an explanation.' },
  所以: { pinyin: 'suǒyǐ', meaning: 'so; therefore', usage: 'Connects what the person wanted to do with the result.' },
  一起: { pinyin: 'yìqǐ', meaning: 'together', usage: 'Adverb — says the speaker went along with him.' },
  刚才: { pinyin: 'gāngcái', meaning: 'just now; a moment ago', usage: 'Time expression — refers to the recent conversation.' },
  是: { pinyin: 'shì', meaning: 'to be; is', usage: 'Verb — introduces the question about meaning.' },
  什么意思: { pinyin: 'shénme yìsi', meaning: 'what does it mean', usage: 'Question phrase — asks for an explanation.' },
  确认: { pinyin: 'quèrèn', meaning: 'to confirm; to make sure', usage: 'Verb — says the speaker wants to check their understanding.' },
  一下: { pinyin: 'yíxià', meaning: 'a little; briefly', usage: 'Softens the request to confirm.' },
  老师: { pinyin: 'lǎoshī', meaning: 'teacher', usage: 'Subject — identifies who taught the word.' },
  教: { pinyin: 'jiāo', meaning: 'to teach', usage: 'Verb — describes what the teacher did.' },
  用法: { pinyin: 'yòngfǎ', meaning: 'way of using; usage', usage: 'Noun — identifies what the teacher explained.' },
  现在: { pinyin: 'xiànzài', meaning: 'now', usage: 'Time expression — says when the speaker understands.' },
  终于: { pinyin: 'zhōngyú', meaning: 'finally; at last', usage: 'Adverb — shows the speaker has understood after learning.' },
  明白: { pinyin: 'míngbai', meaning: 'to understand; clear', usage: 'Verb — describes understanding the explanation.' },
  书: { pinyin: 'shū', meaning: 'book', usage: 'Noun — says where the word was found.' },
  里: { pinyin: 'lǐ', meaning: 'inside; in', usage: 'Shows where the word appeared.' },
  看到: { pinyin: 'kàndào', meaning: 'to see; to notice', usage: 'Verb — describes finding the word while reading.' },
  就: { pinyin: 'jiù', meaning: 'then; right away', usage: 'Adverb — connects seeing the word with writing it down.' },
  它: { pinyin: 'tā', meaning: 'it', usage: 'Pronoun — refers back to the word.' },
  记在: { pinyin: 'jì zài', meaning: 'to write down in', usage: 'Verb phrase — describes recording the word.' },
  本子: { pinyin: 'běnzi', meaning: 'notebook', usage: 'Noun — says where the learner recorded the word.' },
  上: { pinyin: 'shàng', meaning: 'on; onto', usage: 'Shows where the word was written.' },
  关于: { pinyin: 'guānyú', meaning: 'about; regarding', usage: 'Introduces the topic of the question.' },
  有: { pinyin: 'yǒu', meaning: 'to have; there is', usage: 'Verb — says the speaker has a question.' },
  个: { pinyin: 'ge', meaning: 'general measure word', usage: 'Counts one question.' },
  问题: { pinyin: 'wèntí', meaning: 'question; problem', usage: 'Noun — identifies what the speaker wants to ask.' },
  问: { pinyin: 'wèn', meaning: 'to ask', usage: 'Verb — describes what the speaker wants to do.' },
};

const EXAMPLE_TEMPLATES = {
  speechVerb: [
    {
      label: 'IN A CONVERSATION',
      chinese: (entry) => `我想跟你${entry.word}，可以吗？`,
      pinyin: (entry) => `Wǒ xiǎng gēn nǐ ${entry.pinyin}, kěyǐ ma?`,
      english: () => 'I’d like to talk with you. Is that okay?',
      parts: ['我', '想', '跟', '你', 'target', '可以', '吗'],
      usage: 'Target vocabulary — describes talking with the listener.',
    },
    {
      label: 'A SHORT STORY',
      chinese: (entry) => `他不太爱${entry.word}，但是他人很好。`,
      pinyin: (entry) => `Tā bú tài ài ${entry.pinyin}, dànshì tā rén hěn hǎo.`,
      english: () => 'He doesn’t talk much, but he’s a very kind person.',
      parts: ['他', '不', '太', '爱', 'target', '但是', '他', '人', '很', '好'],
      usage: 'Target vocabulary — says what the person does not talk much.',
    },
    {
      label: 'A SHORT STORY',
      chinese: (entry) => `孩子会${entry.word}了，大家都很高兴。`,
      pinyin: (entry) => `Háizi huì ${entry.pinyin} le, dàjiā dōu hěn gāoxìng.`,
      english: () => 'The child can talk now, and everyone is very happy.',
      parts: ['孩子', '会', 'target', '了', '大家', '都', '很', '高兴'],
      usage: 'Target vocabulary — describes a new ability the child has learned.',
    },
    {
      label: 'IN A CONVERSATION',
      chinese: (entry) => `老师让我们轮流${entry.word}，每个人都能听见。`,
      pinyin: (entry) => `Lǎoshī ràng wǒmen lúnliú ${entry.pinyin}, měi ge rén dōu néng tīngjiàn.`,
      english: () => 'The teacher asks us to take turns talking so everyone can hear.',
      parts: ['老师', '让', '我们', '轮流', 'target', '每个人', '都', '能', '听见'],
      usage: 'Target vocabulary — describes what the class takes turns doing.',
    },
  ],
  verb: [
    {
      label: 'IN A CONVERSATION',
      chinese: (entry) => `你先${entry.word}，我一会儿再来找你。`,
      pinyin: (entry) => `Nǐ xiān ${entry.pinyin}, wǒ yíhuǐr zài lái zhǎo nǐ.`,
      english: (entry) => `Go ahead and ${getShortMeaning(entry.english).replace(/^to\s+/i, '')}; I’ll come find you in a little while.`,
      parts: ['你', '先', 'target', '我', '一会儿', '再', '来', '找', '你'],
      usage: 'Target vocabulary — used as the main action in a spoken suggestion.',
    },
    {
      label: 'A SHORT STORY',
      chinese: (entry) => `我昨天试着${entry.word}，今天想再试一次。`,
      pinyin: (entry) => `Wǒ zuótiān shìzhe ${entry.pinyin}, jīntiān xiǎng zài shì yí cì.`,
      english: (entry) => `Yesterday I tried to ${getShortMeaning(entry.english).replace(/^to\s+/i, '')}; today I want to try once more.`,
      parts: ['我', '昨天', '试着', 'target', '今天', '想', '再', '试着', '一次'],
      usage: 'Target vocabulary — names the action the speaker tried yesterday.',
    },
    {
      label: 'IN A CONVERSATION',
      chinese: (entry) => `你会${entry.word}吗？我可以帮你。`,
      pinyin: (entry) => `Nǐ huì ${entry.pinyin} ma? Wǒ kěyǐ bāng nǐ.`,
      english: (entry) => `Can you ${getShortMeaning(entry.english).replace(/^to\s+/i, '')}? I can help you.`,
      parts: ['你', '会', 'target', '吗', '我', '可以', '帮', '你'],
      usage: 'Target vocabulary — follows 会 to ask whether someone can do this action.',
    },
    {
      label: 'A SHORT STORY',
      chinese: (entry) => `他说想${entry.word}，所以我陪他一起去了。`,
      pinyin: (entry) => `Tā shuō xiǎng ${entry.pinyin}, suǒyǐ wǒ péi tā yìqǐ qù le.`,
      english: (entry) => `He said he wanted to ${getShortMeaning(entry.english).replace(/^to\s+/i, '')}, so I went along with him.`,
      parts: ['他', '说', '想', 'target', '所以', '我', '陪', '他', '一起', '去', '了'],
      usage: 'Target vocabulary — follows 想 to describe what the person wanted to do.',
    },
  ],
  adjective: [
    {
      label: 'IN A CONVERSATION',
      chinese: (entry) => `你觉得这家店怎么样？我觉得挺${entry.word}的，下次还来吗？`,
      pinyin: (entry) => `Nǐ juéde zhè jiā diàn zěnmeyàng? Wǒ juéde tǐng ${entry.pinyin} de, xiàcì hái lái ma?`,
      english: (entry) => `What do you think of this place? I think it’s quite ${getShortMeaning(entry.english)}. Should we come back next time?`,
      parts: ['你', '觉得', '这家店', '怎么样', '我', '觉得', '挺', 'target', '的', '下次', '还', '来', '吗'],
      usage: 'Target vocabulary — describes the shop in a casual opinion.',
    },
    {
      label: 'IN A CONVERSATION',
      chinese: (entry) => `今天外面很${entry.word}，我们出去走走吧。`,
      pinyin: (entry) => `Jīntiān wàimiàn hěn ${entry.pinyin}, wǒmen chūqù zǒuzou ba.`,
      english: (entry) => `It’s ${getShortMeaning(entry.english)} outside today. Let’s go for a walk.`,
      parts: ['今天', '外面', '很', 'target', '我们', '出去', '走走', '吧'],
      usage: 'Target vocabulary — describes what it is like outdoors today.',
    },
    {
      label: 'A SHORT STORY',
      chinese: (entry) => `别担心，事情没你想的那么${entry.word}。`,
      pinyin: (entry) => `Bié dānxīn, shìqing méi nǐ xiǎng de nàme ${entry.pinyin}.`,
      english: (entry) => `Don’t worry; things aren’t as ${getShortMeaning(entry.english)} as you think.`,
      parts: ['别', '担心', '事情', '没', '你', '想', '的', '那么', 'target'],
      usage: 'Target vocabulary — describes the situation and follows 那么 to show degree.',
    },
    {
      label: 'IN A CONVERSATION',
      chinese: (entry) => `这个办法听起来很${entry.word}，我们试试看。`,
      pinyin: (entry) => `Zhège bànfǎ tīng qǐlái hěn ${entry.pinyin}, wǒmen shìshi kàn.`,
      english: (entry) => `This idea sounds ${getShortMeaning(entry.english)}. Let’s give it a try.`,
      parts: ['这个办法', '听起来', '很', 'target', '我们', '试试看'],
      usage: 'Target vocabulary — describes the speaker’s impression of an idea.',
    },
  ],
  noun: [
    {
      label: 'A SHORT STORY',
      chinese: (entry) => `关于${entry.word}，我有个问题想问你。`,
      pinyin: (entry) => `Guānyú ${entry.pinyin}, wǒ yǒu ge wèntí xiǎng wèn nǐ.`,
      english: (entry) => `I have a question about ${getShortMeaning(entry.english)} that I wanted to ask you.`,
      parts: ['关于', 'target', '我', '有', '个', '问题', '想', '问', '你'],
      usage: 'Target vocabulary — names the topic of a question in a conversation.',
    },
    {
      label: 'A SHORT STORY',
      chinese: (entry) => `我今天遇到一件跟${entry.word}有关的事，晚上讲给你听。`,
      pinyin: (entry) => `Wǒ jīntiān yùdào yí jiàn gēn ${entry.pinyin} yǒuguān de shì, wǎnshang jiǎng gěi nǐ tīng.`,
      english: (entry) => `Something related to ${getShortMeaning(entry.english)} came up today. I’ll tell you about it tonight.`,
      parts: ['我', '今天', '遇到', '一件', '跟', 'target', '有关', '的', '事', '晚上', '讲给', '你', '听'],
      usage: 'Target vocabulary — names the topic connected to something that happened.',
    },
    {
      label: 'IN A CONVERSATION',
      chinese: (entry) => `你对${entry.word}感兴趣吗？我可以跟你多说一点。`,
      pinyin: (entry) => `Nǐ duì ${entry.pinyin} gǎn xìngqù ma? Wǒ kěyǐ gēn nǐ duō shuō yìdiǎn.`,
      english: (entry) => `Are you interested in ${getShortMeaning(entry.english)}? I can tell you a little more about it.`,
      parts: ['你', '对', 'target', '感兴趣', '吗', '我', '可以', '跟', '你', '多', '说', '一点'],
      usage: 'Target vocabulary — names the topic someone may be interested in.',
    },
    {
      label: 'IN A CONVERSATION',
      chinese: (entry) => `我们先聊聊${entry.word}，再决定下一步。`,
      pinyin: (entry) => `Wǒmen xiān liáoliao ${entry.pinyin}, zài juédìng xià yíbù.`,
      english: (entry) => `Let’s talk about ${getShortMeaning(entry.english)} first, then decide what to do next.`,
      parts: ['我们', '先', '聊聊', 'target', '再', '决定', '下一步'],
      usage: 'Target vocabulary — names the topic of a conversation.',
    },
  ],
  word: [
    {
      label: 'IN A CONVERSATION',
      chinese: (entry) => `你刚才说的「${entry.word}」是什么意思？我想再确认一下。`,
      pinyin: (entry) => `Nǐ gāngcái shuō de “${entry.pinyin}” shì shénme yìsi? Wǒ xiǎng zài quèrèn yíxià.`,
      english: (entry) => `What did “${entry.word}” mean in what you just said? I want to make sure I understood.`,
      parts: ['你', '刚才', '说', '的', 'target', '是', '什么意思', '我', '想', '再', '确认', '一下'],
      usage: 'Target vocabulary — quoted as a word the listener just used.',
    },
    {
      label: 'IN A CONVERSATION',
      chinese: (entry) => `老师今天教了我们「${entry.word}」的用法，我现在终于明白了。`,
      pinyin: (entry) => `Lǎoshī jīntiān jiāo le wǒmen “${entry.pinyin}” de yòngfǎ, wǒ xiànzài zhōngyú míngbai le.`,
      english: (entry) => `The teacher showed us how “${entry.word}” is used today, and now I finally understand.`,
      parts: ['老师', '今天', '教', '了', '我们', 'target', '的', '用法', '我', '现在', '终于', '明白', '了'],
      usage: 'Target vocabulary — discussed as a word being taught.',
    },
    {
      label: 'A SHORT STORY',
      chinese: (entry) => `我在书里看到「${entry.word}」，就把它记在本子上了。`,
      pinyin: (entry) => `Wǒ zài shū lǐ kàn dào “${entry.pinyin}”, jiù bǎ tā jì zài běnzi shàng le.`,
      english: (entry) => `I saw “${entry.word}” in a book, so I wrote it down in my notebook.`,
      parts: ['我', '在', '书', '里', '看到', 'target', '就', '把', '它', '记在', '本子', '上', '了'],
      usage: 'Target vocabulary — quoted as a word the learner came across while reading.',
    },
    {
      label: 'IN A CONVERSATION',
      chinese: (entry) => `如果你不知道「${entry.word}」怎么用，我可以再解释一次。`,
      pinyin: (entry) => `Rúguǒ nǐ bù zhīdào “${entry.pinyin}” zěnme yòng, wǒ kěyǐ zài jiěshì yí cì.`,
      english: (entry) => `If you’re not sure how “${entry.word}” is used, I can explain it again.`,
      parts: ['如果', '你', '不知道', 'target', '怎么用', '我', '可以', '再', '解释', '一次'],
      usage: 'Target vocabulary — discussed as a word whose usage someone is learning.',
    },
  ],
};

const FUNCTION_WORDS = new Set([
  '在', '对', '给', '把', '比', '被', '从', '向', '为了', '因为', '所以', '如果',
  '虽然', '和', '跟', '呢', '吗', '吧', '的', '了', '着', '过', '就', '才', '再',
  '又', '还', '也', '都', '很', '非常', '已经', '突然', '马上',
]);

const FUNCTION_WORD_MEANING =
  /^(?:pronoun|particle|preposition|conjunction|measure word|classifier|interjection|prefix|suffix|bound form|variant of|i\b|you\b|he\b|she\b|it\b|we\b|they\b|this\b|that\b|who\b|what\b|where\b|when\b|which\b|how\b|here\b|there\b|someone\b|everyone\b|anyone\b|something\b|anything\b|nothing\b|each\b|every\b|all\b|both\b|another\b|some\b|very\b|quite\b|rather\b|really\b|also\b|too\b|already\b|still\b|just\b|only\b|again\b|soon\b|always\b|never\b|sometimes\b|slightly\b|suddenly\b|if\b|although\b|because\b|so\b|however\b|but\b|and\b|or\b|before\b|after\b|until\b|while\b|during\b|with\b|without\b|from\b|at\b|in\b|on\b|under\b|over\b|between\b|about\b|for\b|can\b|may\b|must\b|will\b|should\b|could\b|might\b|not\b|no\b|yes\b|perhaps\b|maybe\b|probably\b|as if\b|as though\b)/;

function getExampleType(entry) {
  const meaning = getShortMeaning(entry.english).toLocaleLowerCase();
  if (FUNCTION_WORDS.has(entry.word) || FUNCTION_WORD_MEANING.test(meaning)) {
    return 'word';
  }
  if (entry.word === '说话') return 'speechVerb';
  if (/^to\s/.test(meaning)) {
    return /^to be (?:happy|glad|able|likely|willing|afraid|interested|alive|ready|sure|famous|similar|different|important|correct|wrong)\b/.test(meaning)
      ? 'adjective'
      : 'verb';
  }
  if (/^(?:happy|glad|pretty|beautiful|handsome|good-looking|comfortable|healthy|important|significant|major|sudden|abrupt|unexpected|correct|wrong|good|bad|big|small|large|short|long|hot|cold|warm|cool|busy|tired|easy|difficult|hard|interesting|useful|convenient|expensive|cheap|nice|clean|dirty|quiet|loud|famous|popular|ready|safe|dangerous|kind|friendly|strange|different|same|new|old|young|full|empty|clear|serious|beautiful)\b/.test(meaning) ||
      /(?:ful|ous|ive|able|ible|al|ic|less|ish|ent|ant)$/.test(meaning.split(/\s/)[0])) {
    return 'adjective';
  }
  return 'noun';
}

function createExampleSentences(entry) {
  const templates = EXAMPLE_TEMPLATES[getExampleType(entry)];
  return templates.map((sentence) => ({
    label: sentence.label,
    chinese: sentence.chinese(entry),
    pinyin: sentence.pinyin(entry),
    english: sentence.english(entry),
    parts: sentence.parts.map((word) => {
      if (word === 'target') {
        return {
          word: entry.word,
          pinyin: entry.pinyin,
          meaning: entry.english,
          usage: sentence.usage,
          isTarget: true,
        };
      }
      if (!EXAMPLE_WORDS[word]) {
        throw new Error(`Missing meaning for example word “${word}”.`);
      }
      return { word, ...EXAMPLE_WORDS[word] };
    }),
  }));
}

function getKnowledgeKey(level, entry) {
  return `${level}:${entry.word}:${entry.pinyin}`;
}

function isRecognized(entry, level, knowledge) {
  return (knowledge[getKnowledgeKey(level, entry)]?.streak ?? 0) >= RECOGNITION_STREAK;
}

function loadSavedKnowledge() {
  try {
    const saved = localStorage.getItem(KNOWLEDGE_STORAGE_KEY);
    if (!saved) {
      return { knowledge: {}, persistenceEnabled: true, storageMessage: '' };
    }

    const knowledge = JSON.parse(saved);
    if (
      !knowledge ||
      typeof knowledge !== 'object' ||
      Array.isArray(knowledge) ||
      Object.values(knowledge).some(
        (stats) =>
          !stats ||
          !Number.isInteger(stats.attempts) ||
          !Number.isInteger(stats.correct) ||
          !Number.isInteger(stats.incorrect) ||
          !Number.isInteger(stats.streak) ||
          stats.attempts < 1 ||
          stats.correct < 0 ||
          stats.incorrect < 0 ||
          stats.streak < 0 ||
          stats.attempts !== stats.correct + stats.incorrect ||
          stats.streak > stats.correct ||
          typeof stats.lastPracticed !== 'string' ||
          Number.isNaN(Date.parse(stats.lastPracticed)),
      )
    ) {
      throw new Error('Saved progress has an unexpected format.');
    }

    return { knowledge, persistenceEnabled: true, storageMessage: '' };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Saved progress could not be read.';
    return {
      knowledge: {},
      persistenceEnabled: false,
      storageMessage: `${message} Progress from this session will not be saved.`,
    };
  }
}

function loadSavedPreferences() {
  const progress = loadSavedKnowledge();

  try {
    const savedPinyinPreference = localStorage.getItem(PINYIN_STORAGE_KEY);
    if (savedPinyinPreference !== null && !['true', 'false'].includes(savedPinyinPreference)) {
      throw new Error('The saved pinyin preference has an unexpected value.');
    }

    const savedCycles = localStorage.getItem(LEVEL_CYCLES_STORAGE_KEY);
    const cyclesByLevel = savedCycles ? JSON.parse(savedCycles) : {};
    if (
      !cyclesByLevel ||
      typeof cyclesByLevel !== 'object' ||
      Array.isArray(cyclesByLevel) ||
      Object.entries(cyclesByLevel).some(
        ([level, seenKeys]) =>
          !LEVELS.includes(level) ||
          !Array.isArray(seenKeys) ||
          seenKeys.some((key) => typeof key !== 'string'),
      )
    ) {
      throw new Error('Saved level review progress has an unexpected format.');
    }

    return {
      ...progress,
      showPinyin: savedPinyinPreference !== 'false',
      cyclesByLevel,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The pinyin preference could not be read.';
    return {
      ...progress,
      showPinyin: true,
      cyclesByLevel: {},
      persistenceEnabled: false,
      storageMessage: `${message} Progress, review schedule, and preferences will not be saved.`,
    };
  }
}

function parseCsv(csv) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index];

    if (quoted) {
      if (character === '"' && csv[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\n') {
      row.push(field.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }

  if (field || row.length) {
    row.push(field.replace(/\r$/, ''));
    rows.push(row);
  }

  if (quoted) {
    throw new Error('A vocabulary file contains an unfinished quoted field.');
  }

  const [header, ...records] = rows;
  if (!header) {
    throw new Error('A vocabulary file is empty.');
  }

  const columns = header.map((column) => column.replace(/^\uFEFF/, '').trim());
  const wordColumn = columns.indexOf('word');
  const pinyinColumn = columns.indexOf('pinyin');
  const englishColumn = columns.indexOf('english');

  if ([wordColumn, pinyinColumn, englishColumn].some((column) => column < 0)) {
    throw new Error('A vocabulary file is missing a required column.');
  }

  return records
    .map((record, index) => ({
      id: index,
      word: record[wordColumn]?.trim(),
      pinyin: record[pinyinColumn]?.trim(),
      english: record[englishColumn]?.trim(),
    }))
    .filter((entry) => entry.word && entry.pinyin && entry.english);
}

function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function getShortMeaning(english) {
  return english.split(';')[0].trim();
}

function getMeaningExplanation(entry) {
  const meaning = getShortMeaning(entry.english);
  const type = getExampleType(entry);
  if (type === 'verb' || type === 'speechVerb') {
    return `An action word meaning “${meaning}.”`;
  }
  if (type === 'adjective') {
    return `A describing word meaning “${meaning}.”`;
  }
  if (type === 'noun') {
    return `A word for a person, place, thing, or idea: “${meaning}.”`;
  }
  return `A grammar or connecting word used to express “${meaning}.”`;
}

function createVocabularyIndex(vocabulary) {
  const wordsByFirstCharacter = new Map();
  const seenWords = new Set();

  LEVELS.forEach((level) => {
    (vocabulary[level] ?? []).forEach((entry) => {
      if (seenWords.has(entry.word)) return;
      seenWords.add(entry.word);
      const firstCharacter = Array.from(entry.word)[0];
      if (!wordsByFirstCharacter.has(firstCharacter)) {
        wordsByFirstCharacter.set(firstCharacter, []);
      }
      wordsByFirstCharacter.get(firstCharacter).push(entry);
    });
  });

  wordsByFirstCharacter.forEach((entries) =>
    entries.sort((first, second) => second.word.length - first.word.length),
  );
  return wordsByFirstCharacter;
}

function parseSentenceDatabase(data) {
  if (!data || data.version !== 1 || !Array.isArray(data.sentences)) {
    throw new Error('The bundled sentence file has an unsupported format.');
  }

  return data.sentences.map((sentence, index) => {
    if (
      !sentence ||
      typeof sentence.characters !== 'string' ||
      !sentence.characters.trim() ||
      typeof sentence.pinyin !== 'string' ||
      typeof sentence.english !== 'string' ||
      !sentence.english.trim() ||
      typeof sentence.hskAverage !== 'number' ||
      !Number.isFinite(sentence.hskAverage)
    ) {
      throw new Error(`The bundled sentence file has invalid data in row ${index + 1}.`);
    }

    return { ...sentence, id: index };
  });
}

function getSentenceLevel(hskAverage) {
  const roundedLevel = Math.round(hskAverage);
  return roundedLevel >= 7 ? '7-9' : String(roundedLevel);
}

function normalizeSentenceSearch(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s/g, '')
    .toLocaleLowerCase();
}

function normalizeSentenceAnswer(value) {
  return value
    .normalize('NFC')
    .replace(/[\s，。！？；：,.!?;:"'“”‘’、…—\-（）()【】「」『』《》]/g, '');
}

function segmentSentenceWords(sentence, target, wordsByFirstCharacter) {
  const parts = [];

  for (let index = 0; index < sentence.length;) {
    const candidates = wordsByFirstCharacter.get(sentence[index]) ?? [];
    const match = candidates.find((entry) => sentence.startsWith(entry.word, index));
    if (match) {
      parts.push({
        word: match.word,
        pinyin: match.pinyin,
        meaning: getShortMeaning(match.english),
        usage: match.word === target.word
          ? `The target word is used here to mean “${getShortMeaning(match.english)}.”`
          : `This HSK word adds context: “${getShortMeaning(match.english)}.”`,
        isTarget: match.word === target.word,
      });
      index += match.word.length;
    } else {
      index += 1;
    }
  }

  return parts;
}

function assessSentence(draft, target, wordsByFirstCharacter) {
  const sentence = draft.normalize('NFC').replace(/\s/g, '');
  const targetWord = target.word.normalize('NFC');
  const includesTarget = sentence.includes(targetWord);
  const hanziCount = Array.from(sentence).filter((character) => /[\u3400-\u4dbf\u4e00-\u9fff]/.test(character)).length;
  const contextWords = new Map();

  for (let index = 0; index < sentence.length;) {
    if (sentence.startsWith(targetWord, index)) {
      index += targetWord.length;
      continue;
    }

    const candidates = wordsByFirstCharacter.get(sentence[index]) ?? [];
    const match = candidates.find((entry) => sentence.startsWith(entry.word, index));
    if (match) {
      contextWords.set(match.word, match);
      index += match.word.length;
    } else {
      index += 1;
    }
  }

  const withoutEnding = sentence.replace(/[。！？.!?…」』】）)'"”]+$/g, '');
  const isStandaloneExpression =
    targetWord === withoutEnding &&
    ['你好', '您好', '谢谢', '再见', '对不起', '没关系', '没事'].includes(targetWord);
  const minimumHanzi = Math.max(2, targetWord.length + 1);
  const hasEnoughContext = hanziCount >= minimumHanzi;
  const hasSupportingVocabulary = contextWords.size > 0 || isStandaloneExpression;
  const hasEndingPunctuation = /[。！？.!?…]["'」』】）)]*$/.test(sentence);
  const checks = [
    { label: `Includes the target word 「${target.word}」`, passed: includesTarget },
    { label: `Has enough sentence context (${minimumHanzi}+ Chinese characters)`, passed: hasEnoughContext },
    { label: 'Uses another recognized HSK word', passed: hasSupportingVocabulary },
    { label: 'Ends with sentence punctuation', passed: hasEndingPunctuation },
  ];

  return {
    checks,
    contextWords: [...contextWords.values()],
    includesTarget,
    passed: checks.every((check) => check.passed),
  };
}

function makeQuestion(entry, levelEntries) {
  const correctMeaning = getShortMeaning(entry.english);
  const choices = [
    { id: entry.id, meaning: correctMeaning, explanation: getMeaningExplanation(entry) },
    ...shuffle(levelEntries)
      .filter(
        (candidate) =>
          candidate.id !== entry.id &&
          getShortMeaning(candidate.english).toLocaleLowerCase() !== correctMeaning.toLocaleLowerCase(),
      )
      .map((candidate) => ({
        id: candidate.id,
        meaning: getShortMeaning(candidate.english),
        explanation: getMeaningExplanation(candidate),
      }))
      .filter((choice, index, allChoices) =>
        allChoices.findIndex(
          (candidate) => candidate.meaning.toLocaleLowerCase() === choice.meaning.toLocaleLowerCase(),
        ) === index,
      )
      .slice(0, 3),
  ];

  return { ...entry, choices: shuffle(choices) };
}

function makeSentenceQuestion(sentence, sentencePool, allSentences) {
  const correctMeaning = sentence.english.trim();
  const usedMeanings = new Set([normalizeSentenceSearch(correctMeaning)]);
  const choices = [{ id: 'correct', meaning: correctMeaning, isCorrect: true }];
  const addDistractors = (candidates) => {
    shuffle(candidates).some((candidate) => {
      const meaning = candidate.english.trim();
      const key = normalizeSentenceSearch(meaning);
      if (
        candidate.id === sentence.id ||
        !meaning ||
        usedMeanings.has(key)
      ) {
        return false;
      }

      usedMeanings.add(key);
      choices.push({
        id: `sentence-${candidate.id}`,
        meaning,
        isCorrect: false,
      });
      return choices.length === 4;
    });
  };

  addDistractors(sentencePool.filter(
    (candidate) => getSentenceLevel(candidate.hskAverage) === getSentenceLevel(sentence.hskAverage),
  ));
  if (choices.length < 4) addDistractors(allSentences);

  return { ...sentence, choices: shuffle(choices) };
}

function createExamplesForEntry(entry, sentenceDatabase, level, wordsByFirstCharacter) {
  const candidates = [];
  const seenSentences = new Set();

  sentenceDatabase.forEach((sentence) => {
    const characters = sentence.characters.trim();
    if (seenSentences.has(characters) || !characters.includes(entry.word)) return;
    seenSentences.add(characters);

    const hanziCount = Array.from(characters).filter((character) =>
      /[\u3400-\u4dbf\u4e00-\u9fff]/.test(character),
    ).length;
    if (hanziCount < 5 || hanziCount > 40) return;

    const parts = segmentSentenceWords(characters, entry, wordsByFirstCharacter);
    if (!parts.some((part) => part.isTarget)) return;

    candidates.push({ ...sentence, characters, parts, hanziCount });
  });

  const levelNumber = level === '7-9' ? 7 : Number(level);
  const levelAppropriate = candidates.filter(
    (sentence) => sentence.hskAverage <= levelNumber + 1.5,
  );
  const ranked = (levelAppropriate.length ? levelAppropriate : candidates)
    .map((sentence) => ({
      ...sentence,
      score:
        Math.abs(sentence.hskAverage - (levelNumber + 0.5)) +
        Math.abs(sentence.hanziCount - 16) * 0.025 -
        Math.min(sentence.parts.length, 8) * 0.04,
    }))
    .sort((first, second) => first.score - second.score);

  if (!ranked.length) return createExampleSentences(entry);

  return shuffle(ranked.slice(0, Math.min(20, ranked.length)))
    .slice(0, 4)
    .map((sentence, index) => ({
      id: `${entry.id}-spreadsheet-${index}`,
      label: `SPREADSHEET SENTENCE · HSK AVG ${sentence.hskAverage.toFixed(1)}`,
      chinese: sentence.characters,
      pinyin: sentence.pinyin,
      english: sentence.english,
      parts: sentence.parts,
      source: 'spreadsheet',
    }));
}

function getReviewWeight(entry, level, knowledge) {
  const stats = knowledge[getKnowledgeKey(level, entry)];
  if (!stats) return 1;

  const accuracy = stats.correct / stats.attempts;
  return Math.max(
    0.25,
    1 + Math.min(stats.incorrect, 4) * 1.5 + (1 - accuracy) * 3 - Math.min(stats.streak, 5) * 0.15,
  );
}

function chooseWeightedEntries(entries, count, level, knowledge) {
  const remaining = [...entries];
  const selected = [];

  while (selected.length < count && remaining.length) {
    const weights = remaining.map((entry) => getReviewWeight(entry, level, knowledge));
    const totalWeight = weights.reduce((total, weight) => total + weight, 0);
    let target = Math.random() * totalWeight;
    let selectedIndex = weights.findIndex((weight) => {
      target -= weight;
      return target < 0;
    });

    if (selectedIndex < 0) selectedIndex = remaining.length - 1;
    selected.push(remaining.splice(selectedIndex, 1)[0]);
  }

  return selected;
}

function chooseQuizEntries(entries, level, knowledge, seenKeys) {
  const seen = new Set(seenKeys);
  const notRecognized = entries.filter((entry) => !isRecognized(entry, level, knowledge));
  let unseen = notRecognized.filter((entry) => !seen.has(getKnowledgeKey(level, entry)));
  let cycleReset = false;

  if (!unseen.length) {
    if (!notRecognized.length) {
      return { entries: [], cycleReset: false, complete: true };
    }
    unseen = notRecognized;
    cycleReset = true;
  }

  return {
    entries: chooseWeightedEntries(
      unseen,
      Math.min(QUESTIONS_PER_QUIZ, unseen.length),
      level,
      knowledge,
    ),
    cycleReset,
    complete: false,
  };
}

function LevelMark({ level }) {
  return <span className="level-mark">{level === '7-9' ? '7+' : level}</span>;
}

function PinyinToggle({ showPinyin, onChange }) {
  return (
    <label className="pinyin-toggle">
      <input
        type="checkbox"
        checked={showPinyin}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>Show pinyin</span>
    </label>
  );
}

function SpeechButton({ text, label, speakingText, onSpeak }) {
  const isSpeaking = speakingText === text;
  const stopLabel = label.startsWith('Listen to ')
    ? `Stop speaking ${label.slice('Listen to '.length)}`
    : `Stop ${label.toLocaleLowerCase()}`;

  return (
    <button
      type="button"
      className="speech-button"
      onClick={() => onSpeak(text)}
      aria-label={isSpeaking ? stopLabel : label}
      aria-pressed={isSpeaking}
    >
      <span aria-hidden="true">{isSpeaking ? '■' : '🔊'}</span>
      <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
    </button>
  );
}

function SentenceAnswerReveal({ sentence, showPinyin, speakingText, onSpeak }) {
  return (
    <div className="sentence-reveal">
      <p className="sentence-reveal-chinese" lang="zh">{sentence.characters}</p>
      {showPinyin && <p className="sentence-card-pinyin">{sentence.pinyin}</p>}
      <p className="sentence-card-english">{sentence.english}</p>
      <SpeechButton
        text={sentence.characters}
        label="Listen to the answer"
        speakingText={speakingText}
        onSpeak={onSpeak}
      />
    </div>
  );
}

function ExampleDetails({
  example,
  showPinyin,
  index,
  count,
  onPrevious,
  onNext,
  speakingText,
  onSpeak,
  sentenceDataWarning,
}) {
  return (
    <>
      <div className="example-box">
        <div className="example-navigation">
          <span className="example-label">{example.label} <span>·</span> {index + 1} OF {count}</span>
          <div>
            <button type="button" onClick={onPrevious} disabled={index === 0} aria-label="Previous example">←</button>
            <button type="button" onClick={onNext} disabled={index + 1 === count} aria-label="Next example">→</button>
          </div>
        </div>
        <div className="example-sentence-row">
          <p className="example-chinese" lang="zh">{example.chinese}</p>
          <SpeechButton
            text={example.chinese}
            label="Listen to example sentence"
            speakingText={speakingText}
            onSpeak={onSpeak}
          />
        </div>
        {showPinyin && <p className="example-pinyin">{example.pinyin}</p>}
        <p className="example-english">{example.english}</p>
        {example.source === 'spreadsheet' && (
          <p className="sentence-data-warning">Bundled sentence data · available offline</p>
        )}
        {sentenceDataWarning && (
          <p className="sentence-data-warning" role="status">{sentenceDataWarning}</p>
        )}
      </div>
      <div className="vocabulary-breakdown">
        <span className="example-label">WORD MEANINGS &amp; HOW THEY’RE USED</span>
        <p className="breakdown-note">Only words found in the HSK vocabulary list are defined here.</p>
        <ul>
          {example.parts.map((part, index) => (
            <li className={part.isTarget ? 'target-word' : ''} key={`${part.word}-${index}`}>
              <div className="breakdown-token">
                <span lang="zh">{part.word}</span>
                {showPinyin && <span>{part.pinyin}</span>}
              </div>
              <div>
                <strong>{part.meaning}</strong>
                <p>{part.usage}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function App() {
  const [savedProgress] = useState(() => loadSavedPreferences());
  const [vocabulary, setVocabulary] = useState({});
  const [sentenceDatabase, setSentenceDatabase] = useState([]);
  const [sentenceDataWarning, setSentenceDataWarning] = useState('');
  const [loadError, setLoadError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [selectedLevel, setSelectedLevel] = useState('1');
  const [quizMode, setQuizMode] = useState('meaning');
  const [questions, setQuestions] = useState([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [skipConfirmation, setSkipConfirmation] = useState(false);
  const touchStart = useRef(null);
  const speechSequence = useRef(0);
  const [speakingText, setSpeakingText] = useState('');
  const [speechError, setSpeechError] = useState('');
  const [canInstallVoice, setCanInstallVoice] = useState(false);
  const [sentenceDraft, setSentenceDraft] = useState('');
  const [sentenceRevealed, setSentenceRevealed] = useState(false);
  const [exampleIndex, setExampleIndex] = useState(0);
  const [reviewedWords, setReviewedWords] = useState(() => new Set());
  const [knowledge, setKnowledge] = useState(savedProgress.knowledge);
  const [cyclesByLevel, setCyclesByLevel] = useState(savedProgress.cyclesByLevel);
  const [showPinyin, setShowPinyin] = useState(savedProgress.showPinyin);
  const [persistenceEnabled, setPersistenceEnabled] = useState(savedProgress.persistenceEnabled);
  const [storageMessage, setStorageMessage] = useState(savedProgress.storageMessage);
  const [score, setScore] = useState(0);
  const [screen, setScreen] = useState('home');
  const [historyLevel, setHistoryLevel] = useState('all');
  const [historySearch, setHistorySearch] = useState('');
  const [historySort, setHistorySort] = useState('recent');
  const [historyVisibleCount, setHistoryVisibleCount] = useState(HISTORY_PAGE_SIZE);
  const [sentenceLevel, setSentenceLevel] = useState('1');
  const [sentenceSearch, setSentenceSearch] = useState('');
  const [sentenceSpeed, setSentenceSpeed] = useState('normal');
  const [sentenceVisibleCount, setSentenceVisibleCount] = useState(SENTENCES_PER_PAGE);
  const [sentenceQuizMode, setSentenceQuizMode] = useState('meaning');
  const [sentenceQuizOrigin, setSentenceQuizOrigin] = useState('library');
  const [sentenceQuizQuestions, setSentenceQuizQuestions] = useState([]);
  const [sentenceQuizIndex, setSentenceQuizIndex] = useState(0);
  const [sentenceQuizAnswer, setSentenceQuizAnswer] = useState(null);
  const [sentenceQuizDraft, setSentenceQuizDraft] = useState('');
  const [sentenceQuizRevealed, setSentenceQuizRevealed] = useState(false);
  const [sentenceQuizScore, setSentenceQuizScore] = useState(0);
  const [savedReaderStatuses] = useState(() => loadSavedReaderWordStatuses());
  const [readerWordStatuses, setReaderWordStatuses] = useState(savedReaderStatuses.statuses);
  const [readerWordStorageWarning, setReaderWordStorageWarning] = useState(savedReaderStatuses.warning);
  const [readerBooks, setReaderBooks] = useState([]);
  const [readerLibraryLoading, setReaderLibraryLoading] = useState(true);
  const [activeReaderBook, setActiveReaderBook] = useState(null);
  const [readerPageIndex, setReaderPageIndex] = useState(0);
  const [selectedReaderTokenIndices, setSelectedReaderTokenIndices] = useState([]);
  const [readerAnchorTokenIndex, setReaderAnchorTokenIndex] = useState(null);
  const [readerPopoverPosition, setReaderPopoverPosition] = useState(null);
  const [readerBusy, setReaderBusy] = useState(false);
  const [readerError, setReaderError] = useState('');
  const readerFileInput = useRef(null);
  const readerTokenElements = useRef(new Map());
  const readerSelectionPopover = useRef(null);

  useLayoutEffect(() => {
    if (screen === 'sentences') {
      window.scrollTo(0, 0);
    }
  }, [screen]);

  useEffect(() => {
    let isMounted = true;

    async function loadVocabulary() {
      try {
        const results = await Promise.all(
          LEVELS.map(async (level) => {
            const response = await fetch(`/hsk_vocab_level_${level}.csv`);
            if (!response.ok) {
              throw new Error(`Could not load the HSK ${level} vocabulary file.`);
            }
            return [level, parseCsv(await response.text())];
          }),
        );

        if (isMounted) {
          setVocabulary(Object.fromEntries(results));
        }
      } catch (error) {
        if (isMounted) {
          setLoadError(error instanceof Error ? error.message : 'Could not load the vocabulary files.');
          setIsLoading(false);
        }
        return;
      }

      try {
        const response = await fetch('/sentences.json');
        if (!response.ok) {
          throw new Error('Could not load the bundled sentence examples.');
        }
        const sentences = parseSentenceDatabase(await response.json());
        if (isMounted) setSentenceDatabase(sentences);
      } catch (error) {
        if (isMounted) {
          const message = error instanceof Error ? error.message : 'Could not load the bundled sentence examples.';
          setSentenceDataWarning(`${message} Built-in practice examples will be used instead.`);
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadVocabulary();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    listReaderBooks()
      .then((books) => {
        if (isMounted) {
          setReaderBooks(books.sort((first, second) =>
            second.importedAt.localeCompare(first.importedAt),
          ));
        }
      })
      .catch((error) => {
        if (isMounted) {
          const message = error instanceof Error ? error.message : 'Could not load saved books.';
          setReaderError(`Saved books could not be loaded: ${message}`);
        }
      })
      .finally(() => {
        if (isMounted) setReaderLibraryLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!persistenceEnabled) return;

    try {
      localStorage.setItem(KNOWLEDGE_STORAGE_KEY, JSON.stringify(knowledge));
      localStorage.setItem(LEVEL_CYCLES_STORAGE_KEY, JSON.stringify(cyclesByLevel));
      localStorage.setItem(PINYIN_STORAGE_KEY, String(showPinyin));
      setStorageMessage('');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The browser could not save progress.';
      setStorageMessage(`${message} Progress, review schedule, and preferences will not be saved.`);
      setPersistenceEnabled(false);
    }
  }, [cyclesByLevel, knowledge, persistenceEnabled, showPinyin]);

  const currentQuestion = questions[questionIndex];
  const levelEntries = vocabulary[selectedLevel] ?? [];
  const isCorrect = selectedAnswer !== null && selectedAnswer === currentQuestion?.id;
  const progress = questions.length ? ((questionIndex + (selectedAnswer !== null ? 1 : 0)) / questions.length) * 100 : 0;
  const cycleRemaining = useMemo(() => {
    const seen = new Set(cyclesByLevel[selectedLevel] ?? []);
    return levelEntries.filter(
      (entry) => !isRecognized(entry, selectedLevel, knowledge) && !seen.has(getKnowledgeKey(selectedLevel, entry)),
    ).length;
  }, [cyclesByLevel, knowledge, levelEntries, selectedLevel]);
  const vocabularyByKnowledgeKey = useMemo(() => {
    const entriesByKey = new Map();
    LEVELS.forEach((level) => {
      (vocabulary[level] ?? []).forEach((entry) => {
        const key = getKnowledgeKey(level, entry);
        if (!entriesByKey.has(key)) entriesByKey.set(key, { level, entry });
      });
    });
    return entriesByKey;
  }, [vocabulary]);
  const historyRows = useMemo(
    () => Object.entries(knowledge).flatMap(([key, stats]) => {
      const match = vocabularyByKnowledgeKey.get(key);
      return match ? [{ key, ...match, stats }] : [];
    }),
    [knowledge, vocabularyByKnowledgeKey],
  );
  const vocabularyIndex = useMemo(() => createVocabularyIndex(vocabulary), [vocabulary]);
  const filteredHistory = useMemo(() => {
    if (screen !== 'history') return [];

    const query = historySearch.trim().toLocaleLowerCase();
    const rows = historyRows.filter(({ level, entry }) => {
      if (historyLevel !== 'all' && level !== historyLevel) return false;
      return !query ||
        `${entry.word} ${entry.pinyin} ${entry.english}`.toLocaleLowerCase().includes(query);
    });

    return rows.sort((first, second) => {
      const recentFirst = second.stats.lastPracticed.localeCompare(first.stats.lastPracticed);
      if (historySort === 'missed') {
        return second.stats.incorrect - first.stats.incorrect || recentFirst;
      }
      if (historySort === 'success') {
        const firstAccuracy = first.stats.correct / first.stats.attempts;
        const secondAccuracy = second.stats.correct / second.stats.attempts;
        return firstAccuracy - secondAccuracy || recentFirst;
      }
      if (historySort === 'word') {
        return first.entry.word.localeCompare(second.entry.word);
      }
      return recentFirst;
    });
  }, [historyLevel, historyRows, historySearch, historySort, screen]);
  const visibleHistory = useMemo(
    () => filteredHistory.slice(0, historyVisibleCount),
    [filteredHistory, historyVisibleCount],
  );
  const filteredSentences = useMemo(() => {
    const query = normalizeSentenceSearch(sentenceSearch.trim());
    return sentenceDatabase.filter((sentence) => {
      const matchesLevel =
        sentenceLevel === 'all' || getSentenceLevel(sentence.hskAverage) === sentenceLevel;
      const matchesSearch =
        !query ||
        normalizeSentenceSearch(
          `${sentence.characters} ${sentence.pinyin} ${sentence.english}`,
        ).includes(query);
      return matchesLevel && matchesSearch;
    });
  }, [sentenceDatabase, sentenceLevel, sentenceSearch]);
  const readerPageText = activeReaderBook?.pages[readerPageIndex] ?? '';
  const readerTokens = useMemo(
    () => segmentReaderText(readerPageText, vocabularyIndex),
    [readerPageText, vocabularyIndex],
  );
  const selectedReaderWords = useMemo(
    () => selectedReaderTokenIndices
      .map((tokenIndex) => ({ tokenIndex, ...readerTokens[tokenIndex] }))
      .filter((token) => token.text),
    [readerTokens, selectedReaderTokenIndices],
  );
  const selectedReaderIndices = useMemo(
    () => selectedReaderWords.map(({ tokenIndex }) => tokenIndex),
    [selectedReaderWords],
  );
  const selectedReaderIsContiguous = useMemo(
    () => selectedReaderIndices.every(
      (tokenIndex, index) => index === 0 || tokenIndex === selectedReaderIndices[index - 1] + 1,
    ),
    [selectedReaderIndices],
  );
  const selectedReaderPhrase = useMemo(
    () => selectedReaderWords
      .map(({ text }) => text)
      .join(selectedReaderIsContiguous ? '' : ' · '),
    [selectedReaderIsContiguous, selectedReaderWords],
  );
  const selectedReaderCombinedMeaning = useMemo(
    () => selectedReaderWords
      .map(({ text, entry }) => entry
        ? getShortMeaning(entry.english)
        : `No bundled HSK meaning for ${text}`)
      .join(' + '),
    [selectedReaderWords],
  );
  const readerStatusSummary = useMemo(
    () => Object.values(readerWordStatuses).reduce(
      (summary, status) => ({ ...summary, [status]: summary[status] + 1 }),
      { known: 0, learning: 0 },
    ),
    [readerWordStatuses],
  );
  const selectedLevelSentences = useMemo(
    () => sentenceDatabase.filter((sentence) => getSentenceLevel(sentence.hskAverage) === selectedLevel),
    [sentenceDatabase, selectedLevel],
  );
  const currentSentenceQuestion = sentenceQuizQuestions[sentenceQuizIndex];
  const historyTotals = useMemo(
    () =>
      historyRows.reduce(
        (totals, row) => ({
          correct: totals.correct + row.stats.correct,
          incorrect: totals.incorrect + row.stats.incorrect,
          recognized: totals.recognized + (row.stats.streak >= RECOGNITION_STREAK ? 1 : 0),
        }),
        { correct: 0, incorrect: 0, recognized: 0 },
      ),
    [historyRows],
  );
  const progressSummary = useMemo(() => {
    return {
      practiced: historyRows.length,
      recognized: historyRows.filter(({ stats }) => stats.streak >= RECOGNITION_STREAK).length,
      learning: historyRows.filter(({ stats }) => stats.streak < RECOGNITION_STREAK).length,
    };
  }, [historyRows]);

  useLayoutEffect(() => {
    const popover = readerSelectionPopover.current;
    const anchor = readerTokenElements.current.get(readerAnchorTokenIndex);
    if (!popover || !anchor || !selectedReaderWords.length) {
      setReaderPopoverPosition(null);
      return undefined;
    }

    function updatePosition() {
      const anchorRect = anchor.getBoundingClientRect();
      const margin = 12;
      const gap = 10;
      const popoverWidth = popover.offsetWidth;
      const popoverHeight = popover.offsetHeight;
      const fitsRight = anchorRect.right + popoverWidth + gap <= window.innerWidth - margin;
      const fitsLeft = anchorRect.left - popoverWidth - gap >= margin;
      let placement = 'below';
      let left = Math.max(margin, Math.min(
        anchorRect.left + (anchorRect.width - popoverWidth) / 2,
        window.innerWidth - popoverWidth - margin,
      ));
      let top = anchorRect.bottom + gap;

      if (fitsRight || fitsLeft) {
        placement = fitsRight ? 'right' : 'left';
        left = fitsRight ? anchorRect.right + gap : anchorRect.left - popoverWidth - gap;
        top = Math.max(margin, Math.min(
          anchorRect.top,
          window.innerHeight - popoverHeight - margin,
        ));
      } else if (top + popoverHeight > window.innerHeight - margin) {
        placement = 'above';
        top = anchorRect.top - popoverHeight - gap;
      }

      top = Math.max(margin, Math.min(top, window.innerHeight - popoverHeight - margin));
      const arrowOffset = placement === 'left' || placement === 'right'
        ? anchorRect.top + anchorRect.height / 2 - top - 6
        : anchorRect.left + anchorRect.width / 2 - left - 6;
      const maximumArrowOffset = (placement === 'left' || placement === 'right'
        ? popoverHeight
        : popoverWidth) - 22;
      const boundedArrowOffset = Math.max(10, Math.min(arrowOffset, maximumArrowOffset));
      setReaderPopoverPosition((previous) =>
        previous?.left === left &&
        previous?.top === top &&
        previous?.placement === placement &&
        previous?.arrowOffset === boundedArrowOffset
          ? previous
          : { left, top, placement, arrowOffset: boundedArrowOffset },
      );
    }

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [readerAnchorTokenIndex, readerWordStatuses, selectedReaderWords, showPinyin]);

  const examples = useMemo(() => {
    if (!currentQuestion) return null;
    return createExamplesForEntry(
      currentQuestion,
      sentenceDatabase,
      selectedLevel,
      vocabularyIndex,
    );
  }, [currentQuestion, selectedLevel, sentenceDatabase, vocabularyIndex]);
  const example = examples?.[exampleIndex] ?? examples?.[0];
  const sentenceAssessment = useMemo(() => {
    if (!currentQuestion) return null;
    return assessSentence(sentenceDraft, currentQuestion, vocabularyIndex);
  }, [currentQuestion, sentenceDraft, vocabularyIndex]);

  async function speakChinese(text, rate = 0.85) {
    const request = ++speechSequence.current;
    setSpeechError('');
    setCanInstallVoice(false);

    if (speakingText === text) {
      try {
        await TextToSpeech.stop();
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not stop speech playback.';
        setSpeechError(message);
      } finally {
        if (speechSequence.current === request) setSpeakingText('');
      }
      return;
    }

    setSpeakingText(text);
    try {
      let voiceIndex;
      if (Capacitor.getPlatform() === 'android') {
        const { voices } = await TextToSpeech.getSupportedVoices();
        voiceIndex = voices.findIndex(
          (voice) => voice.localService && voice.lang.toLocaleLowerCase() === 'zh-cn',
        );
        if (voiceIndex < 0) {
          voiceIndex = voices.findIndex(
            (voice) => voice.localService && voice.lang.toLocaleLowerCase().startsWith('zh'),
          );
        }
        if (voiceIndex < 0) {
          setCanInstallVoice(true);
          throw new Error(
            'No offline Chinese voice is available. Install an offline Chinese voice in your phone’s text-to-speech settings.',
          );
        }
      } else if (Capacitor.isNativePlatform()) {
        const { supported } = await TextToSpeech.isLanguageSupported({ lang: 'zh-CN' });
        if (!supported) {
          throw new Error('No Simplified Chinese voice is available on this device.');
        }
      }

      await TextToSpeech.speak({
        text,
        lang: 'zh-CN',
        rate,
        pitch: 1,
        volume: 1,
        ...(voiceIndex === undefined ? {} : { voice: voiceIndex }),
        queueStrategy: QueueStrategy.Flush,
      });
    } catch (error) {
      if (speechSequence.current === request) {
        const message = error instanceof Error ? error.message : 'Speech playback failed.';
        setSpeechError(`Speech playback failed: ${message}`);
      }
    } finally {
      if (speechSequence.current === request) setSpeakingText('');
    }
  }

  async function openVoiceSetup() {
    try {
      await TextToSpeech.openInstall();
      setSpeechError('Check the voice-data screen. Install an offline Chinese voice, then try listening again.');
      setCanInstallVoice(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not open Android voice setup.';
      setSpeechError(`Could not open Android voice setup: ${message}`);
    }
  }

  function openSentenceLibrary() {
    setSentenceLevel(selectedLevel);
    setSentenceQuizMode('meaning');
    setSentenceSearch('');
    setSentenceVisibleCount(SENTENCES_PER_PAGE);
    setScreen('sentences');
  }

  function setReaderWordStatus(word, status) {
    const nextStatuses = { ...readerWordStatuses };
    if (status) nextStatuses[word] = status;
    else delete nextStatuses[word];

    try {
      localStorage.setItem(READER_WORD_STATUS_STORAGE_KEY, JSON.stringify(nextStatuses));
      setReaderWordStatuses(nextStatuses);
      setReaderWordStorageWarning('');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The browser could not save reading word statuses.';
      setReaderWordStorageWarning(`${message} Reading word statuses were not saved.`);
    }
  }

  function toggleReaderToken(tokenIndex) {
    const isSelected = selectedReaderTokenIndices.includes(tokenIndex);
    const nextSelection = isSelected
      ? selectedReaderTokenIndices.filter((index) => index !== tokenIndex)
      : [...selectedReaderTokenIndices, tokenIndex].sort((first, second) => first - second);
    setSelectedReaderTokenIndices(nextSelection);
    setReaderAnchorTokenIndex(
      isSelected
        ? nextSelection[nextSelection.length - 1] ?? null
        : tokenIndex,
    );
  }

  async function openReaderBook(book) {
    setReaderBusy(true);
    setReaderError('');
    try {
      const [pages, savedPageIndex] = await Promise.all([
        loadReaderBookPages(book.id),
        loadReaderPageIndex(book.id),
      ]);
      if (!Array.isArray(pages) || !pages.length) {
        throw new Error('The saved book has no readable pages. Import it again to restore its content.');
      }

      const pageIndex = Math.min(savedPageIndex, pages.length - 1);
      setActiveReaderBook({ ...book, pages });
      setReaderPageIndex(pageIndex);
      setSelectedReaderTokenIndices([]);
      setReaderAnchorTokenIndex(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not open this saved book.';
      setReaderError(`The book could not be opened: ${message}`);
    } finally {
      setReaderBusy(false);
    }
  }

  async function importReaderBook(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setReaderBusy(true);
    setReaderError('');
    try {
      const { format, pages } = await extractReaderBook(file);
      const book = {
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
        name: file.name,
        format,
        importedAt: new Date().toISOString(),
        pageCount: pages.length,
      };
      await saveReaderBook(book, pages);
      setReaderBooks((savedBooks) => [book, ...savedBooks]);
      setActiveReaderBook({ ...book, pages });
      setReaderPageIndex(0);
      setSelectedReaderTokenIndices([]);
      setReaderAnchorTokenIndex(null);
      setScreen('reader');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not import this book.';
      setReaderError(`The book could not be imported: ${message}`);
    } finally {
      setReaderBusy(false);
      input.value = '';
    }
  }

  async function removeReaderBook(book) {
    if (!window.confirm(`Remove “${book.name}” and its saved reading position from this device?`)) return;

    setReaderBusy(true);
    setReaderError('');
    try {
      await deleteReaderBook(book.id);
      setReaderBooks((savedBooks) => savedBooks.filter((savedBook) => savedBook.id !== book.id));
      if (activeReaderBook?.id === book.id) {
        setActiveReaderBook(null);
        setSelectedReaderTokenIndices([]);
        setReaderAnchorTokenIndex(null);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not remove this book.';
      setReaderError(`The book could not be removed: ${message}`);
    } finally {
      setReaderBusy(false);
    }
  }

  function changeReaderPage(nextPageIndex) {
    if (!activeReaderBook) return;
    setReaderPageIndex(nextPageIndex);
    setSelectedReaderTokenIndices([]);
    setReaderAnchorTokenIndex(null);
    saveReaderPageIndex(activeReaderBook.id, nextPageIndex).catch((error) => {
      const message = error instanceof Error ? error.message : 'Could not save the reading position.';
      setReaderError(`The reading position could not be saved: ${message}`);
    });
  }

  function startSentenceQuiz(
    mode = sentenceQuizMode,
    questionPool = filteredSentences,
    level = sentenceLevel,
    origin = sentenceQuizOrigin,
  ) {
    const uniqueSentences = [
      ...new Map(questionPool.map((sentence) => [sentence.characters, sentence])).values(),
    ];
    const selectedSentences = shuffle(uniqueSentences).slice(0, 10);
    if (!selectedSentences.length) return;

    setSentenceQuizQuestions(
      selectedSentences.map((sentence) => makeSentenceQuestion(sentence, sentenceDatabase, sentenceDatabase)),
    );
    setSentenceLevel(level);
    setSentenceQuizMode(mode);
    setSentenceQuizOrigin(origin);
    setSentenceQuizIndex(0);
    setSentenceQuizAnswer(null);
    setSentenceQuizDraft('');
    setSentenceQuizRevealed(false);
    setSentenceQuizScore(0);
    setSpeechError('');
    setCanInstallVoice(false);
    setScreen('sentence-quiz');
  }

  function startSentenceTranslationFromHome() {
    setSentenceSearch('');
    setSentenceVisibleCount(SENTENCES_PER_PAGE);
    startSentenceQuiz('translation', selectedLevelSentences, selectedLevel, 'home');
  }

  function returnFromSentenceQuiz() {
    if (sentenceQuizOrigin === 'home') {
      setScreen('home');
      return;
    }

    if (sentenceQuizMode === 'translation') setSentenceQuizMode('meaning');
    setScreen('sentences');
  }

  function answerSentenceQuiz(choice) {
    if (sentenceQuizMode !== 'meaning' || sentenceQuizAnswer !== null) return;

    setSentenceQuizAnswer(choice.id);
    if (choice.isCorrect) {
      setSentenceQuizScore((score) => score + 1);
    }
  }

  function submitSentenceQuizDraft() {
    if (!sentenceQuizDraft.trim() || sentenceQuizRevealed) return;

    setSentenceQuizRevealed(true);
    if (sentenceQuizMode === 'dictation') {
      const matches = normalizeSentenceAnswer(sentenceQuizDraft) ===
        normalizeSentenceAnswer(currentSentenceQuestion.characters);
      setSentenceQuizAnswer(matches ? 'correct' : 'incorrect');
      if (matches) setSentenceQuizScore((score) => score + 1);
    }
  }

  function assessSentenceTranslation(matchesMeaning) {
    if (sentenceQuizMode !== 'translation' || sentenceQuizAnswer !== null) return;

    setSentenceQuizAnswer(matchesMeaning ? 'correct' : 'incorrect');
    if (matchesMeaning) setSentenceQuizScore((score) => score + 1);
  }

  function continueSentenceQuiz() {
    if (sentenceQuizIndex + 1 === sentenceQuizQuestions.length) {
      setScreen('sentence-results');
      return;
    }

    setSentenceQuizIndex((index) => index + 1);
    setSentenceQuizAnswer(null);
    setSentenceQuizDraft('');
    setSentenceQuizRevealed(false);
  }

  function startQuiz() {
    const entries = vocabulary[selectedLevel] ?? [];
    const selection = chooseQuizEntries(
      entries,
      selectedLevel,
      knowledge,
      cyclesByLevel[selectedLevel] ?? [],
    );
    if (selection.complete) {
      setQuestions([]);
      setScreen('complete');
      return;
    }
    if (selection.cycleReset) {
      setCyclesByLevel((previousCycles) => ({ ...previousCycles, [selectedLevel]: [] }));
    }

    const nextQuestions = selection.entries.map((entry) => makeQuestion(entry, entries));

    setQuestions(nextQuestions);
    setQuestionIndex(0);
    setSelectedAnswer(null);
    setSkipConfirmation(false);
    setSentenceDraft('');
    setSentenceRevealed(false);
    setExampleIndex(0);
    setReviewedWords(new Set());
    setScore(0);
    setScreen('quiz');
  }

  function recordAnswer(wasCorrect, answerId = wasCorrect ? currentQuestion.id : -1) {
    if (selectedAnswer !== null) return;

    setSkipConfirmation(false);
    setSelectedAnswer(answerId);
    if (wasCorrect) {
      setScore((currentScore) => currentScore + 1);
    }

    const key = getKnowledgeKey(selectedLevel, currentQuestion);
    setKnowledge((previousKnowledge) => {
      const previousStats = previousKnowledge[key] ?? {
        attempts: 0,
        correct: 0,
        incorrect: 0,
        streak: 0,
      };
      return {
        ...previousKnowledge,
        [key]: {
          attempts: previousStats.attempts + 1,
          correct: previousStats.correct + (wasCorrect ? 1 : 0),
          incorrect: previousStats.incorrect + (wasCorrect ? 0 : 1),
          streak: wasCorrect ? previousStats.streak + 1 : 0,
          lastPracticed: new Date().toISOString(),
        },
      };
    });
    setCyclesByLevel((previousCycles) => {
      const seen = new Set(previousCycles[selectedLevel] ?? []);
      seen.add(key);
      return { ...previousCycles, [selectedLevel]: [...seen] };
    });

    if (!wasCorrect && !reviewedWords.has(currentQuestion.id)) {
      setQuestions((previousQuestions) => {
        const insertAt = Math.min(questionIndex + 3, previousQuestions.length);
        return [
          ...previousQuestions.slice(0, insertAt),
          { ...currentQuestion, isReview: true },
          ...previousQuestions.slice(insertAt),
        ];
      });
      setReviewedWords((previousWords) => new Set(previousWords).add(currentQuestion.id));
    }
  }

  function chooseAnswer(answerId) {
    recordAnswer(answerId === currentQuestion.id, answerId);
  }

  function revealSentenceExample(event) {
    event.preventDefault();
    if (sentenceDraft.trim()) setSentenceRevealed(true);
  }

  function continueQuiz() {
    if (questionIndex + 1 === questions.length) {
      setScreen('results');
      return;
    }
    setQuestionIndex((index) => index + 1);
    setSelectedAnswer(null);
    setSkipConfirmation(false);
    setSentenceDraft('');
    setSentenceRevealed(false);
    setExampleIndex(0);
  }

  function skipCurrentQuestion() {
    if (!currentQuestion || selectedAnswer !== null) return;

    const reviewWillBeAdded = !reviewedWords.has(currentQuestion.id);
    recordAnswer(false, -1);
    setSkipConfirmation(false);
    setSentenceDraft('');
    setSentenceRevealed(false);
    setExampleIndex(0);

    const nextIndex = questionIndex + 1;
    if (nextIndex >= questions.length && !reviewWillBeAdded) {
      setScreen('results');
      return;
    }
    setQuestionIndex(nextIndex);
    setSelectedAnswer(null);
  }

  function handleTouchStart(event) {
    if (event.touches.length !== 1 || skipConfirmation) {
      touchStart.current = null;
      return;
    }
    touchStart.current = {
      x: event.touches[0].clientX,
      y: event.touches[0].clientY,
    };
  }

  function handleTouchEnd(event) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || screen !== 'quiz' || !event.changedTouches.length) return;

    const end = event.changedTouches[0];
    const deltaX = start.x - end.clientX;
    const deltaY = Math.abs(start.y - end.clientY);
    if (deltaX < 65 || deltaX < deltaY * 1.25) return;

    if (selectedAnswer === null) {
      setSkipConfirmation(true);
    } else {
      continueQuiz();
    }
  }

  if (isLoading) {
    return (
      <main className="loading-screen">
        <span className="loading-mark">文</span>
        <p>Getting your words ready…</p>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="message-screen">
        <span className="eyebrow">WORDWISE · HSK 3.0</span>
        <h1>We couldn’t load your vocabulary.</h1>
        <p>{loadError} Please check that the CSV files are available and try refreshing.</p>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" onClick={() => setScreen('home')} aria-label="Wordwise home">
          <span className="brand-mark">文</span>
          <span>wordwise</span>
        </a>
        <div className="topbar-note"><span className="status-dot" /> Your daily Chinese practice</div>
        {screen !== 'home' && (
          <button
            className="text-button"
            onClick={() => {
              if (screen === 'sentence-quiz' || screen === 'sentence-results') {
                returnFromSentenceQuiz();
              } else {
                setScreen('home');
              }
            }}
          >
            {screen === 'sentence-quiz' || screen === 'sentence-results'
              ? sentenceQuizOrigin === 'home'
                ? 'Back to practice'
                : 'Back to sentence library'
              : screen === 'history' || screen === 'sentences'
                || screen === 'reader'
              ? 'Back to practice'
              : screen === 'complete'
                ? 'Choose another level'
                : 'Exit quiz'}
          </button>
        )}
      </header>

      {screen === 'home' && (
        <section className="home-layout">
          <div className="hero-copy">
            <span className="eyebrow"><span className="eyebrow-line" /> HSK 3.0 VOCABULARY</span>
            <h1>Small steps.<br /><span>Stronger words.</span></h1>
            <p className="hero-description">
              Practice meanings, write your own Chinese sentences, and revisit the words that need a little more time.
            </p>
            <div className="hero-proof">
              <span className="proof-avatars" aria-hidden="true"><i>学</i><i>习</i><i>中</i></span>
              <span>Made for your next <strong>“I know that one!”</strong> moment.</span>
            </div>
          </div>

          <section className="level-panel" aria-labelledby="level-heading">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">CHOOSE YOUR PATH</span>
                <h2 id="level-heading">Where would you like to start?</h2>
              </div>
              <span className="level-count">7 LEVELS</span>
            </div>
            <div className="mode-selector" role="group" aria-label="Choose a quiz type">
              <button
                className={`mode-option${quizMode === 'meaning' ? ' selected' : ''}`}
                onClick={() => setQuizMode('meaning')}
                aria-pressed={quizMode === 'meaning'}
              >
                <span>Word meaning</span>
                <span>Multiple choice</span>
              </button>
              <button
                className={`mode-option${quizMode === 'sentence' ? ' selected' : ''}`}
                onClick={() => setQuizMode('sentence')}
                aria-pressed={quizMode === 'sentence'}
              >
                <span>Write a sentence</span>
                <span>Type in Chinese</span>
              </button>
              <button
                className={`mode-option${quizMode === 'translation' ? ' selected' : ''}`}
                onClick={() => setQuizMode('translation')}
                aria-pressed={quizMode === 'translation'}
              >
                <span>Translate a sentence</span>
                <span>English prompt · Chinese answer</span>
              </button>
            </div>
            <div className="study-preferences">
              <PinyinToggle showPinyin={showPinyin} onChange={setShowPinyin} />
              <span>Turn it off to test your recall</span>
            </div>
            <div className="level-grid">
              {LEVELS.map((level) => {
                const selected = level === selectedLevel;
                const count = vocabulary[level]?.length ?? 0;
                return (
                  <button
                    className={`level-card${selected ? ' selected' : ''}`}
                    key={level}
                    onClick={() => setSelectedLevel(level)}
                    aria-pressed={selected}
                  >
                    <span className="level-card-top">
                      <LevelMark level={level} />
                      <span className="level-check" aria-hidden="true">{selected ? '✓' : ''}</span>
                    </span>
                    <span className="level-card-name">HSK {level}</span>
                    <span className="level-card-count">{count.toLocaleString()} words</span>
                  </button>
                );
              })}
            </div>
            <div className="knowledge-summary">
              <div>
                <span className="knowledge-number">{progressSummary.practiced}</span>
                <span className="knowledge-label">words practiced</span>
              </div>
              <div>
                <span className="knowledge-number">{progressSummary.recognized}</span>
                <span className="knowledge-label">recognized</span>
              </div>
              <div>
                <span className="knowledge-number">{progressSummary.learning}</span>
                <span className="knowledge-label">still learning</span>
              </div>
              <span className={`save-status${storageMessage ? ' save-warning' : ''}`} role="status">
                {storageMessage || 'Saved on this device'}
              </span>
              <button className="history-link" onClick={() => setScreen('history')}>
                View history <span aria-hidden="true">↗</span>
              </button>
            </div>
            <div className="panel-footer">
              <span className="session-note">
                <span className="clock-icon">◷</span>
                {quizMode === 'sentence'
                  ? 'Write, compare, and self-check'
                  : quizMode === 'translation'
                    ? `${selectedLevelSentences.length.toLocaleString()} sentences in HSK ${selectedLevel}`
                    : cycleRemaining
                      ? `${cycleRemaining} new words left in this level cycle`
                      : 'Learning words are ready for another round'}
              </span>
              <button
                className="start-button"
                onClick={quizMode === 'translation' ? startSentenceTranslationFromHome : startQuiz}
                disabled={quizMode === 'translation' ? !selectedLevelSentences.length : !levelEntries.length}
              >
                {quizMode === 'translation' ? 'Start translation quiz' : 'Start practicing'}
                <span aria-hidden="true">↗</span>
              </button>
            </div>
          </section>

          <div className="home-footnote">
            <span>01 — LEARN AT YOUR PACE</span>
            <button className="sentence-library-link" onClick={openSentenceLibrary}>
              Browse sentence audio <span aria-hidden="true">↗</span>
            </button>
            <button className="sentence-library-link" onClick={() => setScreen('reader')}>
              Read a book <span aria-hidden="true">↗</span>
            </button>
            <span>Built from the HSK 3.0 vocabulary list</span>
          </div>
        </section>
      )}

      {screen === 'reader' && (
        <section className="reader-layout" aria-labelledby="reader-heading">
          <div className="reader-header">
            <div>
              <span className="eyebrow">CHINESE READING · SAVED ON THIS DEVICE</span>
              <h1 id="reader-heading">Read a book</h1>
              <p>
                Tap words to see their HSK meanings. Select several neighboring words to build a phrase
                and compare each meaning in context.
              </p>
            </div>
            <div className="reader-import">
              <label className="visually-hidden" htmlFor="reader-book-file">
                Choose a PDF, EPUB, or UTF-8 text book
              </label>
              <input
                className="visually-hidden"
                id="reader-book-file"
                ref={readerFileInput}
                type="file"
                accept=".pdf,.epub,.txt,application/pdf,application/epub+zip,text/plain"
                onChange={importReaderBook}
              />
              <button
                className="start-button"
                type="button"
                onClick={() => readerFileInput.current?.click()}
                disabled={readerBusy}
              >
                {readerBusy ? 'Please wait…' : 'Import a book'}
                <span aria-hidden="true">↗</span>
              </button>
            </div>
          </div>

          <div className="reader-preferences">
            <PinyinToggle showPinyin={showPinyin} onChange={setShowPinyin} />
            <span>
              {readerStatusSummary.known} known · {readerStatusSummary.learning} learning · saved on this device
            </span>
          </div>

          {readerError && <p className="reader-message reader-error" role="alert">{readerError}</p>}
          {readerWordStorageWarning && (
            <p className="reader-message reader-warning" role="status">{readerWordStorageWarning}</p>
          )}
          {speechError && (
            <div className="speech-feedback" role="alert">
              <span>{speechError}</span>
              {canInstallVoice && (
                <button type="button" onClick={openVoiceSetup}>Open Chinese voice setup</button>
              )}
            </div>
          )}

          <section className="reader-library" aria-label="Your imported books">
            <div className="reader-section-heading">
              <div>
                <span className="eyebrow">YOUR OFFLINE LIBRARY</span>
                <h2>Imported books</h2>
              </div>
            </div>
            {readerLibraryLoading ? (
              <p className="reader-empty">Loading your saved books…</p>
            ) : readerBooks.length ? (
              <div className="reader-book-list">
                {readerBooks.map((book) => (
                  <article className="reader-book-row" key={book.id}>
                    <div className="reader-book-info">
                      <strong>{book.name}</strong>
                      <span>
                        {book.format} · {book.pageCount} reading pages · imported {new Date(book.importedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="reader-book-actions">
                      <button
                        className="reader-open-button"
                        type="button"
                        onClick={() => openReaderBook(book)}
                        disabled={readerBusy}
                      >
                        {activeReaderBook?.id === book.id ? 'Open again' : 'Open'}
                      </button>
                      <button
                        className="reader-remove-button"
                        type="button"
                        onClick={() => removeReaderBook(book)}
                        disabled={readerBusy}
                      >
                        Remove
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="reader-empty">
                Import a text-based PDF, EPUB, or UTF-8 .txt book to start reading offline.
              </p>
            )}
          </section>

          {activeReaderBook && (
            <section className="reader-workspace" aria-label={`Reading ${activeReaderBook.name}`}>
              <div className="reader-book-heading">
                <div>
                  <span className="eyebrow">{activeReaderBook.format} · {activeReaderBook.name}</span>
                  <h2>Build meaning from the words around it</h2>
                </div>
                <span className="reader-page-count">
                  PAGE {readerPageIndex + 1} / {activeReaderBook.pages.length}
                </span>
              </div>

              <div className="reader-columns">
                <article className="reader-page">
                  <p className="reader-instruction">
                    Tap one HSK word for its gloss, or tap several neighboring words to see them together.
                  </p>
                  <div className="reader-page-text" lang="zh-Hans">
                    {readerTokens.map((token, index) => {
                      if (!token.isChinese) return <span key={index}>{token.text}</span>;
                      const status = readerWordStatuses[token.text];
                      const isSelected = selectedReaderTokenIndices.includes(index);
                      return (
                        <button
                          className={`reader-word${status ? ` reader-word-${status}` : ''}${isSelected ? ' reader-word-selected' : ''}`}
                          type="button"
                          key={index}
                          ref={(element) => {
                            if (element) readerTokenElements.current.set(index, element);
                            else readerTokenElements.current.delete(index);
                          }}
                          title={token.entry
                            ? `${token.entry.pinyin}: ${token.entry.english}`
                            : 'Not in the bundled HSK list; select it to mark your familiarity.'}
                          aria-pressed={isSelected}
                          onClick={() => toggleReaderToken(index)}
                        >
                          {token.text}
                        </button>
                      );
                    })}
                  </div>
                  <div className="reader-page-navigation">
                    <button
                      className="reader-open-button"
                      type="button"
                      onClick={() => changeReaderPage(readerPageIndex - 1)}
                      disabled={readerPageIndex === 0}
                    >
                      ← Previous
                    </button>
                    <button
                      className="reader-open-button"
                      type="button"
                      onClick={() => changeReaderPage(readerPageIndex + 1)}
                      disabled={readerPageIndex + 1 >= activeReaderBook.pages.length}
                    >
                      Next →
                    </button>
                  </div>
                </article>

                {selectedReaderWords.length > 0 && (
                  <aside
                    className="reader-selection"
                    aria-live="polite"
                    data-placement={readerPopoverPosition?.placement}
                    ref={readerSelectionPopover}
                    style={readerPopoverPosition
                      ? {
                        left: `${readerPopoverPosition.left}px`,
                        top: `${readerPopoverPosition.top}px`,
                        '--reader-arrow-offset': `${readerPopoverPosition.arrowOffset}px`,
                      }
                      : { visibility: 'hidden' }}
                  >
                    <div className="reader-popover-heading">
                      <div>
                        <span className="eyebrow">WORD-BY-WORD MEANING</span>
                        <h3>
                          {selectedReaderWords.length > 1
                            ? selectedReaderIsContiguous ? 'Selected phrase' : 'Selected words'
                            : 'Selected word'}
                        </h3>
                      </div>
                      <button
                        className="reader-popover-close"
                        type="button"
                        aria-label="Close word meanings"
                        onClick={() => {
                          setSelectedReaderTokenIndices([]);
                          setReaderAnchorTokenIndex(null);
                        }}
                      >
                        ×
                      </button>
                    </div>
                    <p className="reader-selected-phrase" lang="zh-Hans">{selectedReaderPhrase}</p>
                    {selectedReaderWords.length > 1 && (
                      <>
                        <section className="reader-combined-meaning">
                          <span className="eyebrow">COMBINED MEANING · APPROXIMATE</span>
                          <p>{selectedReaderCombinedMeaning}</p>
                        </section>
                        <p className="reader-gloss-note">
                          This combines each word’s first HSK gloss in order. Natural English can differ with context.
                        </p>
                      </>
                    )}
                    <ol className="reader-word-breakdown">
                      {selectedReaderWords.map(({ tokenIndex, text, entry }) => {
                        const status = readerWordStatuses[text];
                        return (
                          <li key={`${tokenIndex}-${text}`}>
                            <div className="reader-breakdown-heading">
                              <strong lang="zh">{text}</strong>
                              {entry && (
                                <>
                                  {showPinyin && <span>{entry.pinyin}</span>}
                                  <SpeechButton
                                    text={text}
                                    label={`Listen to ${text}`}
                                    speakingText={speakingText}
                                    onSpeak={speakChinese}
                                  />
                                </>
                              )}
                            </div>
                            <p>{entry?.english ?? 'No HSK dictionary entry is bundled for this word or phrase.'}</p>
                            <div className="reader-status-actions">
                              <button
                                type="button"
                                className={status === 'known' ? 'reader-status-active' : ''}
                                aria-pressed={status === 'known'}
                                onClick={() => setReaderWordStatus(text, 'known')}
                              >
                                I know it
                              </button>
                              <button
                                type="button"
                                className={status === 'learning' ? 'reader-status-active' : ''}
                                aria-pressed={status === 'learning'}
                                onClick={() => setReaderWordStatus(text, 'learning')}
                              >
                                Still learning
                              </button>
                              {status && (
                                <button
                                  type="button"
                                  onClick={() => setReaderWordStatus(text, '')}
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                    <button
                      className="reader-clear-selection"
                      type="button"
                      onClick={() => {
                        setSelectedReaderTokenIndices([]);
                        setReaderAnchorTokenIndex(null);
                      }}
                    >
                      Clear selected words
                    </button>
                  </aside>
                )}
              </div>
            </section>
          )}

          <p className="reader-footnote">
            Books and reading positions stay on this device. Word meanings come from the bundled HSK list and work offline.
            Scanned PDFs need OCR and are not supported.
          </p>
        </section>
      )}

      {screen === 'sentences' && (
        <section className="sentence-library" aria-labelledby="sentence-library-heading">
          <div className="sentence-library-header">
            <div>
              <span className="eyebrow">HSK 3.0 · OFFLINE SENTENCE PRACTICE</span>
              <h1 id="sentence-library-heading">Listen by level</h1>
              <p>Browse example sentences, read their translations, and listen at your own pace.</p>
            </div>
            <button className="start-button" onClick={() => startSentenceQuiz()} disabled={!filteredSentences.length}>
              {sentenceQuizMode === 'meaning'
                ? 'Start listening quiz'
                : 'Start dictation quiz'}
              <span aria-hidden="true">↗</span>
            </button>
          </div>

          <div className="sentence-library-filters" aria-label="Sentence filters">
            <label>
              <span>HSK level</span>
              <select
                aria-label="HSK sentence level"
                value={sentenceLevel}
                onChange={(event) => {
                  setSentenceLevel(event.target.value);
                  setSentenceVisibleCount(SENTENCES_PER_PAGE);
                }}
              >
                <option value="all">All levels</option>
                {LEVELS.map((level) => <option key={level} value={level}>HSK {level}</option>)}
              </select>
            </label>
            <label className="sentence-search">
              <span>Search</span>
              <input
                type="search"
                aria-label="Search sentences"
                placeholder="中文, pinyin, or English"
                value={sentenceSearch}
                onChange={(event) => {
                  setSentenceSearch(event.target.value);
                  setSentenceVisibleCount(SENTENCES_PER_PAGE);
                }}
              />
            </label>
            <fieldset className="sentence-speed">
              <legend>Audio speed</legend>
              {[
                { value: 'normal', label: 'Normal' },
                { value: 'slow', label: 'Slow' },
              ].map((speed) => (
                <label key={speed.value}>
                  <input
                    type="radio"
                    name="sentence-speed"
                    value={speed.value}
                    checked={sentenceSpeed === speed.value}
                    onChange={() => setSentenceSpeed(speed.value)}
                  />
                  <span>{speed.label}</span>
                </label>
              ))}
            </fieldset>
            <PinyinToggle showPinyin={showPinyin} onChange={setShowPinyin} />
          </div>

          <div className="sentence-quiz-mode-picker" role="group" aria-label="Choose a sentence quiz type">
            <span className="eyebrow">CHOOSE HOW TO PRACTICE</span>
            <div>
              {[
                { id: 'meaning', title: 'Listen & choose', detail: 'Pick the English meaning' },
                { id: 'dictation', title: 'Listen & type', detail: 'Write the Chinese you hear' },
              ].map((mode) => (
                <button
                  className={`sentence-quiz-mode${sentenceQuizMode === mode.id ? ' selected' : ''}`}
                  key={mode.id}
                  onClick={() => setSentenceQuizMode(mode.id)}
                  aria-pressed={sentenceQuizMode === mode.id}
                >
                  <strong>{mode.title}</strong>
                  <span>{mode.detail}</span>
                </button>
              ))}
            </div>
          </div>

          <p className="sentence-library-count" role="status">
            {filteredSentences.length
              ? `Showing ${Math.min(sentenceVisibleCount, filteredSentences.length).toLocaleString()} of ${filteredSentences.length.toLocaleString()} sentences · bundled for offline use`
              : 'No sentences match these filters.'}
          </p>

          {sentenceDataWarning && (
            <p className="sentence-library-warning" role="alert">
              {sentenceDataWarning} The sentence library needs its bundled sentence file.
            </p>
          )}

          {speechError && (
            <div className="speech-feedback" role="alert">
              <span>{speechError}</span>
              {canInstallVoice && (
                <button type="button" onClick={openVoiceSetup}>Open Chinese voice setup</button>
              )}
            </div>
          )}

          {filteredSentences.length > 0 && (
            <div className="sentence-list">
              {filteredSentences.slice(0, sentenceVisibleCount).map((sentence, index) => (
                <article
                  className="sentence-card"
                  key={`${sentence.characters}-${sentence.pinyin}-${index}`}
                >
                  <div className="sentence-card-heading">
                    <span className="sentence-level-label">
                      HSK {getSentenceLevel(sentence.hskAverage)} · average {sentence.hskAverage.toFixed(1)}
                    </span>
                    <SpeechButton
                      text={sentence.characters}
                      label={`Listen to sentence ${index + 1}`}
                      speakingText={speakingText}
                      onSpeak={(text) => speakChinese(text, sentenceSpeed === 'slow' ? 0.62 : 0.9)}
                    />
                  </div>
                  <h2 lang="zh">{sentence.characters}</h2>
                  {showPinyin && <p className="sentence-card-pinyin">{sentence.pinyin}</p>}
                  <p className="sentence-card-english">{sentence.english}</p>
                </article>
              ))}
            </div>
          )}

          {sentenceVisibleCount < filteredSentences.length && (
            <button
              className="sentence-load-more"
              onClick={() => setSentenceVisibleCount((count) => count + SENTENCES_PER_PAGE)}
            >
              Load more sentences
            </button>
          )}

          <p className="sentence-library-footnote">
            Sentence and translation data is bundled with the app. HSK filters use the rounded spreadsheet average.
            Audio uses the Chinese voice installed on your device.
          </p>
        </section>
      )}

      {screen === 'sentence-quiz' && currentSentenceQuestion && (
        <section className="sentence-listening-quiz" aria-labelledby="sentence-quiz-heading">
          <div className="sentence-listening-heading">
            <div>
              <span className="eyebrow">
                HSK {sentenceLevel === 'all' ? 'ALL LEVELS' : sentenceLevel} · SENTENCE PRACTICE
              </span>
              <h1 id="sentence-quiz-heading">
                {sentenceQuizMode === 'meaning'
                  ? 'What does the sentence mean?'
                  : sentenceQuizMode === 'dictation'
                    ? 'Type the sentence you hear'
                    : 'Translate the meaning into Chinese'}
              </h1>
              <p>
                {sentenceQuizMode === 'meaning'
                  ? 'Listen, then choose the English meaning.'
                  : sentenceQuizMode === 'dictation'
                    ? 'Listen and type the Chinese sentence. Its English meaning appears after you check.'
                    : 'Write a Chinese translation, then compare it with the example.'}
                {sentenceQuizMode !== 'translation' && ' Replay the audio as often as you need.'}
              </p>
            </div>
            <span className="sentence-quiz-count">
              {String(sentenceQuizIndex + 1).padStart(2, '0')} / {String(sentenceQuizQuestions.length).padStart(2, '0')}
            </span>
          </div>
          <div className="progress-track" aria-label={`Sentence ${sentenceQuizIndex + 1} of ${sentenceQuizQuestions.length}`}>
            <span
              style={{
                width: `${((sentenceQuizIndex + (sentenceQuizAnswer !== null ? 1 : 0)) / sentenceQuizQuestions.length) * 100}%`,
              }}
            />
          </div>

          <div className="sentence-listening-card">
            {sentenceQuizMode === 'translation' ? (
              <div className="sentence-english-prompt">
                <span className="eyebrow">WRITE THIS IN CHINESE</span>
                <p>{currentSentenceQuestion.english}</p>
              </div>
            ) : (
              <div className="sentence-listening-audio">
                <span className="eyebrow">LISTEN TO THE CHINESE SENTENCE</span>
                <SpeechButton
                  text={currentSentenceQuestion.characters}
                  label="Play sentence audio"
                  speakingText={speakingText}
                  onSpeak={(text) => speakChinese(text, sentenceSpeed === 'slow' ? 0.62 : 0.9)}
                />
              </div>
            )}

            {speechError && (
              <div className="speech-feedback" role="alert">
                <span>{speechError}</span>
                {canInstallVoice && (
                  <button type="button" onClick={openVoiceSetup}>Open Chinese voice setup</button>
                )}
              </div>
            )}

            {sentenceQuizMode === 'meaning' && (
              <div className="sentence-answer-list" role="group" aria-label="Choose the English meaning">
                {currentSentenceQuestion.choices.map((choice, index) => {
                  const isSelected = sentenceQuizAnswer === choice.id;
                  let stateClass = '';
                  if (sentenceQuizAnswer !== null && choice.isCorrect) stateClass = ' answer-correct';
                  else if (isSelected) stateClass = ' answer-incorrect';

                  return (
                    <button
                      className={`answer-option${stateClass}`}
                      key={choice.id}
                      onClick={() => answerSentenceQuiz(choice)}
                      disabled={sentenceQuizAnswer !== null}
                    >
                      <span className="option-letter">{String.fromCharCode(65 + index)}</span>
                      <span className="option-copy">
                        <span className="option-meaning">{choice.meaning}</span>
                      </span>
                      {sentenceQuizAnswer !== null && choice.isCorrect && (
                        <span className="option-result">✓</span>
                      )}
                      {isSelected && !choice.isCorrect && (
                        <span className="option-result">×</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {sentenceQuizMode !== 'meaning' && (
              <div className="sentence-answer-input">
                <label htmlFor="sentence-quiz-draft">
                  {sentenceQuizMode === 'dictation'
                    ? 'Type the Chinese characters you heard'
                    : 'Your Chinese translation'}
                </label>
                <textarea
                  id="sentence-quiz-draft"
                  lang="zh-Hans"
                  value={sentenceQuizDraft}
                  onChange={(event) => setSentenceQuizDraft(event.target.value)}
                  placeholder="Type your answer in Chinese"
                  disabled={sentenceQuizRevealed}
                  rows={3}
                />
                <p>
                  {sentenceQuizMode === 'dictation'
                    ? 'The dictation check compares characters; spaces and punctuation do not matter.'
                    : 'Translations can vary. You will compare yours with the example and rate your answer.'}
                </p>
                {!sentenceQuizRevealed && (
                  <button
                    className="continue-button"
                    type="button"
                    disabled={!sentenceQuizDraft.trim()}
                    onClick={submitSentenceQuizDraft}
                  >
                    {sentenceQuizMode === 'dictation' ? 'Check my dictation' : 'Reveal example and meaning'}
                    <span aria-hidden="true">→</span>
                  </button>
                )}
              </div>
            )}

            {sentenceQuizMode === 'meaning' && sentenceQuizAnswer !== null && (
              <div
                className={`answer-feedback${sentenceQuizAnswer === 'correct' ? ' feedback-correct' : ' feedback-incorrect'}`}
                aria-live="polite"
              >
                <div className="feedback-heading">
                  <span className="feedback-icon">{sentenceQuizAnswer === 'correct' ? '✓' : '↗'}</span>
                  <span>{sentenceQuizAnswer === 'correct' ? 'That’s right!' : 'Not quite — here’s what it means.'}</span>
                </div>
                <SentenceAnswerReveal
                  sentence={currentSentenceQuestion}
                  showPinyin={showPinyin}
                  speakingText={speakingText}
                  onSpeak={(text) => speakChinese(text, sentenceSpeed === 'slow' ? 0.62 : 0.9)}
                />
              </div>
            )}

            {sentenceQuizMode === 'dictation' && sentenceQuizRevealed && (
              <div
                className={`answer-feedback${sentenceQuizAnswer === 'correct' ? ' feedback-correct' : ' feedback-incorrect'}`}
                aria-live="polite"
              >
                <div className="feedback-heading">
                  <span className="feedback-icon">{sentenceQuizAnswer === 'correct' ? '✓' : '↗'}</span>
                  <span>
                    {sentenceQuizAnswer === 'correct'
                      ? 'Exact match!'
                      : 'Not an exact match — compare with the sentence and meaning.'}
                  </span>
                </div>
                <SentenceAnswerReveal
                  sentence={currentSentenceQuestion}
                  showPinyin={showPinyin}
                  speakingText={speakingText}
                  onSpeak={(text) => speakChinese(text, sentenceSpeed === 'slow' ? 0.62 : 0.9)}
                />
              </div>
            )}

            {sentenceQuizMode === 'translation' && sentenceQuizRevealed && (
              <div className="sentence-translation-review">
                <div className="sentence-user-answer">
                  <span className="eyebrow">YOUR CHINESE TRANSLATION</span>
                  <p lang="zh">{sentenceQuizDraft}</p>
                </div>
                <SentenceAnswerReveal
                  sentence={currentSentenceQuestion}
                  showPinyin={showPinyin}
                  speakingText={speakingText}
                  onSpeak={(text) => speakChinese(text, sentenceSpeed === 'slow' ? 0.62 : 0.9)}
                />
                {sentenceQuizAnswer === null ? (
                  <div className="sentence-translation-check">
                    <p>The app cannot reliably grade every valid Chinese translation. Compare your answer with the example:</p>
                    <div>
                      <button className="self-check-button" onClick={() => assessSentenceTranslation(true)}>
                        I conveyed the meaning
                      </button>
                      <button className="self-check-button" onClick={() => assessSentenceTranslation(false)}>
                        I need more practice
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={`answer-feedback${sentenceQuizAnswer === 'correct' ? ' feedback-correct' : ' feedback-incorrect'}`}>
                    {sentenceQuizAnswer === 'correct'
                      ? 'Marked as understood. Nice work!'
                      : 'We’ll count this as more practice for next time.'}
                  </div>
                )}
              </div>
            )}

            {sentenceQuizAnswer !== null && (
              <button className="continue-button" onClick={continueSentenceQuiz}>
                {sentenceQuizIndex + 1 === sentenceQuizQuestions.length ? 'See results' : 'Next sentence'}
                <span aria-hidden="true">→</span>
              </button>
            )}
          </div>
        </section>
      )}

      {screen === 'sentence-results' && (
        <section className="results-layout">
          <span className="results-spark" aria-hidden="true">✳</span>
          <span className="eyebrow">
            SENTENCE PRACTICE · HSK {sentenceLevel === 'all' ? 'ALL LEVELS' : sentenceLevel}
          </span>
          <h1>Sentence practice<br /><span>complete.</span></h1>
          <div className="score-card">
            <span className="score-number">{sentenceQuizScore}<i>/{sentenceQuizQuestions.length}</i></span>
            <span className="score-label">
              {sentenceQuizMode === 'meaning'
                ? 'correct meanings'
                : sentenceQuizMode === 'dictation'
                  ? 'exact sentences'
                  : 'self-rated matches'}
            </span>
            <p>Try another round or choose a different sentence level.</p>
          </div>
          <div className="results-actions">
            <button className="start-button" onClick={() => startSentenceQuiz()}>
              {sentenceQuizMode === 'meaning'
                ? 'Try another listening quiz'
                : sentenceQuizMode === 'dictation'
                  ? 'Try another dictation quiz'
                  : 'Try another translation quiz'}
            </button>
            <button className="text-button" onClick={returnFromSentenceQuiz}>
              {sentenceQuizOrigin === 'home' ? 'Back to practice' : 'Back to sentence library'}
            </button>
          </div>
        </section>
      )}

      {screen === 'history' && (
        <section className="history-layout" aria-labelledby="history-heading">
          <div className="history-header">
            <div>
              <span className="eyebrow">YOUR LOCAL STUDY RECORD</span>
              <h1 id="history-heading">Word history</h1>
              <p>See how often you’ve answered each word correctly or missed it.</p>
            </div>
            <div className="history-filters">
              <label>
                <span className="visually-hidden">Search words</span>
                <input
                  type="search"
                  placeholder="Search a word or meaning"
                  value={historySearch}
                  onChange={(event) => {
                    setHistoryVisibleCount(HISTORY_PAGE_SIZE);
                    setHistorySearch(event.target.value);
                  }}
                />
              </label>
              <label>
                <span className="visually-hidden">Filter by HSK level</span>
                <select
                  value={historyLevel}
                  onChange={(event) => {
                    setHistoryVisibleCount(HISTORY_PAGE_SIZE);
                    setHistoryLevel(event.target.value);
                  }}
                >
                  <option value="all">All levels</option>
                  {LEVELS.map((level) => <option key={level} value={level}>HSK {level}</option>)}
                </select>
              </label>
              <label>
                <span className="visually-hidden">Sort study history</span>
                <select
                  value={historySort}
                  onChange={(event) => {
                    setHistoryVisibleCount(HISTORY_PAGE_SIZE);
                    setHistorySort(event.target.value);
                  }}
                >
                  <option value="recent">Recently practiced</option>
                  <option value="missed">Most missed</option>
                  <option value="success">Lowest success rate</option>
                  <option value="word">A–Z</option>
                </select>
              </label>
            </div>
          </div>

          <div className="history-totals">
            <div><span>Correct answers</span><strong>{historyTotals.correct}</strong></div>
            <div><span>Missed answers</span><strong>{historyTotals.incorrect}</strong></div>
            <div><span>Words practiced</span><strong>{historyRows.length}</strong></div>
            <div><span>Recognized (3 in a row)</span><strong>{historyTotals.recognized}</strong></div>
          </div>
          <p className="history-note">Counts and success rates include meaning quizzes and your self-rated sentence checks.</p>

          {filteredHistory.length ? (
            <>
              <div className="history-list">
                {visibleHistory.map(({ key, level, entry, stats }) => (
                  <article className="history-row" key={key}>
                    <div className="history-word">
                      <strong lang="zh">{entry.word}</strong>
                      {showPinyin && <span>{entry.pinyin}</span>}
                      <span className="history-level">HSK {level}</span>
                    </div>
                    <p className="history-meaning">{entry.english}</p>
                    <div className="history-count history-correct">
                      <span>Correct</span><strong>{stats.correct}</strong>
                    </div>
                    <div className="history-count history-missed">
                      <span>Missed</span><strong>{stats.incorrect}</strong>
                    </div>
                    <div className="history-count history-mastery">
                      <span>Streak</span>
                      <strong>
                        {stats.streak >= RECOGNITION_STREAK
                          ? 'Recognized'
                          : `${stats.streak}/${RECOGNITION_STREAK}`}
                      </strong>
                    </div>
                    <div className="history-count history-success">
                      <span>Success rate</span>
                      <strong>{Math.round((stats.correct / stats.attempts) * 100)}%</strong>
                    </div>
                    <time dateTime={stats.lastPracticed}>
                      {new Date(stats.lastPracticed).toLocaleDateString()}
                    </time>
                  </article>
                ))}
              </div>
              <div className="history-pagination" aria-live="polite">
                <span>Showing {visibleHistory.length} of {filteredHistory.length} words</span>
                {visibleHistory.length < filteredHistory.length && (
                  <button
                    className="text-button"
                    onClick={() => setHistoryVisibleCount((count) => count + HISTORY_PAGE_SIZE)}
                  >
                    Show 40 more
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="history-empty">
              <h2>{historyRows.length ? 'No matching words' : 'Your history starts with your first quiz'}</h2>
              <p>
                {historyRows.length
                  ? 'Try a different search or HSK level.'
                  : 'Practice a few words and your correct and missed answers will appear here.'}
              </p>
              {!historyRows.length && (
                <button className="start-button" onClick={() => setScreen('home')}>Choose a level</button>
              )}
            </div>
          )}
        </section>
      )}

      {screen === 'quiz' && currentQuestion && (
        <section className="quiz-layout">
          <div className="quiz-heading">
            <div className="quiz-level-label">
              <LevelMark level={selectedLevel} />
              <span>HSK {selectedLevel} · {quizMode === 'sentence' ? 'Sentence practice' : 'Meaning practice'}</span>
            </div>
            <div className="quiz-tools">
              <PinyinToggle showPinyin={showPinyin} onChange={setShowPinyin} />
              <span className="question-count">QUESTION <strong>{String(questionIndex + 1).padStart(2, '0')}</strong><span> / {String(questions.length).padStart(2, '0')}</span></span>
            </div>
          </div>
          <div className="progress-track" aria-label={`Question ${questionIndex + 1} of ${questions.length}`}>
            <span style={{ width: `${progress}%` }} />
          </div>
          <div
            className="question-card"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={() => { touchStart.current = null; }}
          >
            <div className="question-prompt">
              <span className="eyebrow">
                {quizMode === 'sentence' ? 'WRITE A SENTENCE USING THIS WORD' : 'WHAT DOES THIS WORD MEAN?'}
              </span>
              {currentQuestion.isReview && <span className="review-badge">REVIEW WORD</span>}
              <span className="question-number">{String(questionIndex + 1).padStart(2, '0')} <i>/ {String(questions.length).padStart(2, '0')}</i></span>
            </div>
            {skipConfirmation && (
              <div className="skip-confirmation" role="alert">
                <div>
                  <strong>Skip this word?</strong>
                  <p>We’ll count it as missed and bring it back later for review.</p>
                </div>
                <div className="skip-actions">
                  <button type="button" onClick={() => setSkipConfirmation(false)}>Keep trying</button>
                  <button type="button" onClick={skipCurrentQuestion}>Skip and mark missed</button>
                </div>
              </div>
            )}
            <div className="word-display">
              <button
                type="button"
                className="word-pronunciation"
                onClick={() => speakChinese(currentQuestion.word)}
                aria-label={speakingText === currentQuestion.word ? 'Stop word pronunciation' : `Listen to ${currentQuestion.word}`}
                aria-pressed={speakingText === currentQuestion.word}
              >
                <span className="hanzi" lang="zh">{currentQuestion.word}</span>
                {showPinyin && <span className="word-pinyin">{currentQuestion.pinyin}</span>}
                <span className="word-audio-hint">{speakingText === currentQuestion.word ? '■ Stop' : '🔊 Tap to listen'}</span>
              </button>
            </div>
            {speechError && (
              <div className="speech-feedback" role="alert">
                <span>{speechError}</span>
                {canInstallVoice && (
                  <button type="button" onClick={openVoiceSetup}>Open Chinese voice setup</button>
                )}
              </div>
            )}
            {selectedAnswer === null && (
              <p className="swipe-hint">Swipe left for the next word. Skipping without an answer counts as missed.</p>
            )}
            {quizMode === 'meaning' && (
              <>
                <div className="answer-list" role="group" aria-label="Choose the English meaning">
                  {currentQuestion.choices.map((choice, index) => {
                    const isSelected = selectedAnswer === choice.id;
                    const isAnswer = choice.id === currentQuestion.id;
                    let stateClass = '';
                    if (selectedAnswer !== null && isAnswer) stateClass = ' answer-correct';
                    else if (isSelected && !isAnswer) stateClass = ' answer-incorrect';

                    return (
                      <button
                        className={`answer-option${stateClass}`}
                        key={`${choice.id}-${index}`}
                        onClick={() => chooseAnswer(choice.id)}
                        disabled={selectedAnswer !== null}
                      >
                        <span className="option-letter">{String.fromCharCode(65 + index)}</span>
                        <span className="option-copy">
                          <span className="option-explanation">{choice.explanation}</span>
                          <span className="option-meaning">{choice.meaning}</span>
                        </span>
                        {selectedAnswer !== null && isAnswer && <span className="option-result">✓</span>}
                        {isSelected && !isAnswer && <span className="option-result">×</span>}
                      </button>
                    );
                  })}
                </div>
                {selectedAnswer !== null && (
                  <div className={`answer-feedback${isCorrect ? ' feedback-correct' : ' feedback-incorrect'}`} aria-live="polite">
                    <div className="feedback-heading">
                      <span className="feedback-icon">{isCorrect ? '✓' : '↗'}</span>
                      <span>{isCorrect ? 'That’s right!' : 'Not quite — keep going!'}</span>
                      <span className="full-meaning">{currentQuestion.english}</span>
                    </div>
                    <ExampleDetails
                      example={example}
                      showPinyin={showPinyin}
                      index={exampleIndex}
                      count={examples.length}
                      onPrevious={() => setExampleIndex((index) => index - 1)}
                      onNext={() => setExampleIndex((index) => index + 1)}
                      speakingText={speakingText}
                      onSpeak={speakChinese}
                      sentenceDataWarning={sentenceDataWarning}
                    />
                  </div>
                )}
                {selectedAnswer === null && (
                  <p className="gentle-hint"><span>✳</span> Choose the explanation that best fits the word</p>
                )}
                {selectedAnswer !== null && (
                  <button className="continue-button" onClick={continueQuiz}>
                    {questionIndex + 1 === questions.length ? 'See your results' : 'Next word'}
                    <span aria-hidden="true">→</span>
                  </button>
                )}
              </>
            )}
            {quizMode === 'sentence' && (
              <>
                <p className="sentence-meaning"><strong>Meaning:</strong> {currentQuestion.english}</p>
                <form className="sentence-builder" onSubmit={revealSentenceExample}>
                  <label htmlFor="sentence-draft">Write a complete Chinese sentence using this word</label>
                  <p className="sentence-check-hint">Include the word, other HSK vocabulary, and sentence punctuation.</p>
                  <textarea
                    id="sentence-draft"
                    lang="zh-Hans"
                    value={sentenceDraft}
                    onChange={(event) => setSentenceDraft(event.target.value)}
                    placeholder={`Write a full sentence with 「${currentQuestion.word}」 and end with 。`}
                    disabled={sentenceRevealed}
                    rows={3}
                  />
                  {!sentenceRevealed && (
                    <button className="continue-button" type="submit" disabled={!sentenceDraft.trim()}>
                      Compare with an example <span aria-hidden="true">→</span>
                    </button>
                  )}
                </form>
                {sentenceRevealed && (
                  <div className="sentence-review">
                    <div className="written-sentence">
                      <span className="example-label">YOUR SENTENCE</span>
                      <p lang="zh-Hans">{sentenceDraft}</p>
                      {sentenceDraft.trim() && (
                        <SpeechButton
                          text={sentenceDraft}
                          label="Listen to your sentence"
                          speakingText={speakingText}
                          onSpeak={speakChinese}
                        />
                      )}
                      {!sentenceAssessment.includesTarget && (
                        <p className="sentence-notice">
                          Try including the target word 「{currentQuestion.word}」 in your sentence.
                        </p>
                      )}
                    </div>
                    <section className="sentence-checks" aria-labelledby="sentence-check-heading">
                      <h3 id="sentence-check-heading">Sentence checks</h3>
                      <ul>
                        {sentenceAssessment.checks.map((check) => (
                          <li className={check.passed ? 'check-passed' : 'check-needs-work'} key={check.label}>
                            <span aria-hidden="true">{check.passed ? '✓' : '○'}</span>
                            {check.label}
                          </li>
                        ))}
                      </ul>
                      <p className="checker-limitations">
                        These checks look for the target, sentence context, known HSK words, and punctuation.
                        They cannot confirm Chinese grammar or whether the meaning is natural.
                      </p>
                      {sentenceAssessment.contextWords.length > 0 && (
                        <div className="recognized-words">
                          <strong>Other HSK words found:</strong>
                          <ul>
                            {sentenceAssessment.contextWords.slice(0, 6).map((entry) => (
                              <li key={`${entry.word}-${entry.pinyin}`}>
                                <span lang="zh">{entry.word}</span>
                                {showPinyin && <span>{entry.pinyin}</span>}
                                <span>{entry.english}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      <button
                        className="edit-sentence-button"
                        type="button"
                        onClick={() => setSentenceRevealed(false)}
                      >
                        Edit my sentence
                      </button>
                    </section>
                    <ExampleDetails
                      example={example}
                      showPinyin={showPinyin}
                      index={exampleIndex}
                      count={examples.length}
                      onPrevious={() => setExampleIndex((index) => index - 1)}
                      onNext={() => setExampleIndex((index) => index + 1)}
                      speakingText={speakingText}
                      onSpeak={speakChinese}
                      sentenceDataWarning={sentenceDataWarning}
                    />
                    {selectedAnswer === null ? (
                      <div className="self-check">
                        <p>{sentenceAssessment.passed ? 'All checks pass. Does it feel natural to you?' : 'Fix the checks above or choose more practice.'}</p>
                        <div>
                          <button
                            className="self-check-button"
                            onClick={() => recordAnswer(true)}
                            disabled={!sentenceAssessment.passed}
                          >
                            I used it well
                          </button>
                          <button className="self-check-button" onClick={() => recordAnswer(false)}>I need more practice</button>
                        </div>
                      </div>
                    ) : (
                      <div className={`answer-feedback${isCorrect ? ' feedback-correct' : ' feedback-incorrect'}`} aria-live="polite">
                        {isCorrect ? 'Nice work — your confidence is saved.' : 'We’ll bring this word back for another try.'}
                      </div>
                    )}
                    {selectedAnswer !== null && (
                      <button className="continue-button" onClick={continueQuiz}>
                        {questionIndex + 1 === questions.length ? 'See your results' : 'Next word'}
                        <span aria-hidden="true">→</span>
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      )}

      {screen === 'complete' && (
        <section className="results-layout">
          <span className="results-spark" aria-hidden="true">✳</span>
          <span className="eyebrow">HSK {selectedLevel} · LEVEL COMPLETE</span>
          <h1>You’ve recognized<br /><span>every word in this level.</span></h1>
          <p className="complete-description">
            Words are marked recognized after {RECOGNITION_STREAK} correct answers in a row.
            This level has no words left to review.
          </p>
          <div className="results-actions">
            <button className="start-button" onClick={() => setScreen('home')}>Choose another level</button>
            <button className="text-button" onClick={() => setScreen('history')}>View your word history</button>
          </div>
        </section>
      )}

      {screen === 'results' && (
        <section className="results-layout">
          <span className="results-spark" aria-hidden="true">✳</span>
          <span className="eyebrow">PRACTICE COMPLETE · HSK {selectedLevel}</span>
          <h1>You showed up.<br /><span>That’s what counts.</span></h1>
          <div className="score-card">
            <span className="score-number">{score}<i>/{questions.length}</i></span>
            <span className="score-label">
              {quizMode === 'sentence' ? 'sentences you felt confident using' : 'words answered correctly'}
            </span>
            <div className="score-track"><span style={{ width: `${(score / questions.length) * 100}%` }} /></div>
            <p>{score === questions.length ? 'A perfect round — beautifully done.' : 'Every round makes the next word a little easier.'}</p>
          </div>
          <div className="results-actions">
            <button className="start-button" onClick={startQuiz}>Practice this level again <span aria-hidden="true">↗</span></button>
            <button className="text-button" onClick={() => setScreen('home')}>Choose another level</button>
          </div>
        </section>
      )}

      <footer className="site-footer">
        <span>WORDWISE <span className="footer-separator">/</span> A LITTLE PRACTICE GOES A LONG WAY</span>
        <span>Unofficial HSK 3.0 study tool</span>
      </footer>
    </main>
  );
}

export default App;
