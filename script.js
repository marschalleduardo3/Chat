document.addEventListener('DOMContentLoaded', () => {
    loadAndDisplayChat();
});

async function loadAndDisplayChat() {
    try {
        const response = await fetch('./_chat.txt');
        if (!response.ok) {
            throw new Error(`Erro ao carregar o arquivo: ${response.statusText}`);
        }
        const text = await response.text();
        const messages = parseChat(text);
        renderMessages(messages);
    } catch (error) {
        console.error('Não foi possível carregar o chat:', error);
        const chatContainer = document.getElementById('chat-container');
        chatContainer.innerHTML = `<div class="system-message">Erro ao carregar o chat. Verifique se o arquivo '_chat.txt' está na pasta correta e se você está usando um servidor local.</div>`;
    }
}

function parseChat(chatText) {
    const lines = chatText.split('\n');
    const messages = [];
    // Regex para identificar o início de uma nova mensagem
    const messageRegex = /^\[(\d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}:\d{2})\] ([^:]+): (.*)/s;

    let currentMessage = null;

    for (const line of lines) {
        // Ignora linhas vazias
        if (!line.trim()) continue;

        const match = line.match(messageRegex);

        if (match) {
            if (currentMessage) messages.push(currentMessage); // Salva a mensagem anterior
            currentMessage = {
                timestamp: match[1],
                author: match[2],
                content: [match[3]] // O 's' flag no regex já lida com quebras de linha iniciais
            };
        } else if (currentMessage && line.trim() !== '') {
            // Se for uma continuação da mensagem anterior
            currentMessage.content.push(line.trim());
        }
    }

    // Adiciona a última mensagem ao array após o loop
    if (currentMessage) {
        messages.push(currentMessage);
    }

    // Junta o conteúdo de cada mensagem e remove espaços extras
    messages.forEach(msg => msg.content = msg.content.join('\n').trim());

    return messages;
}

function renderMessages(messages) {
    const chatContainer = document.getElementById('chat-container');
    chatContainer.innerHTML = ''; // Limpa o container

    for (const msg of messages) {
        const messageEl = document.createElement('div');
        const messageType = msg.author === 'Leonardo' ? 'sent' : 'received';
        messageEl.classList.add('message', messageType);

        // Autor (para mensagens recebidas)
        if (messageType === 'received') {
            const authorEl = document.createElement('div');
            authorEl.classList.add('author');
            authorEl.textContent = msg.author;
            messageEl.appendChild(authorEl);
        }

        const contentEl = document.createElement('div');
        contentEl.classList.add('content');
        
        const fullContent = msg.content.replace(/\n/g, '<br>');

        // Lida com diferentes tipos de conteúdo
        handleContent(contentEl, fullContent);

        messageEl.appendChild(contentEl);

        // Timestamp
        const timestampEl = document.createElement('div');
        timestampEl.classList.add('timestamp');
        timestampEl.textContent = msg.timestamp.split(', ')[1]; // Apenas a hora
        messageEl.appendChild(timestampEl);

        chatContainer.appendChild(messageEl);
    }
    
    // Rola para a última mensagem
    chatContainer.scrollTop = chatContainer.scrollHeight;

    // Inicializa os players de áudio customizados
    setupCustomAudioPlayers();
}

function handleContent(element, content) {
    // Remove o caractere invisível ‎ (U+200E)
    const cleanContent = content.replace(/\u200E/g, '').replace(/<br>/g, '\n');

    // Regex para anexos
    const attachmentMatch = cleanContent.match(/<anexado: (.*?)>/);
    const omittedMatch = cleanContent.match(/(áudio ocultado|imagem ocultada|vídeo omitido|documento omitido)/);
    const deletedMatch = cleanContent.match(/Mensagem apagada/);
    const locationMatch = cleanContent.match(/Localização: (https?:\/\/[^\s]+)/);

    if (attachmentMatch) {
        const fileName = attachmentMatch[1];
        const mediaPath = `${fileName}`;
        element.classList.add('media-message');

        if (fileName.endsWith('.opus')) {
            element.innerHTML = `<audio controls src="${mediaPath}"></audio>`;
        } else if (fileName.endsWith('.jpg') || fileName.endsWith('.jpeg') || fileName.endsWith('.png') || fileName.endsWith('.webp')) {
            element.innerHTML = `<img src="${mediaPath}" alt="Imagem anexada" onclick="window.open('${mediaPath}', '_blank')">`;
        } else if (fileName.endsWith('.mp4')) {
            element.innerHTML = `<video controls src="${mediaPath}"></video>`;
        } else {
            element.innerHTML = `📎 <a href="${mediaPath}" target="_blank">${fileName}</a>`;
        }
    } else if (omittedMatch || deletedMatch) {
        element.classList.add('media-message');
        element.innerHTML = `<em>${cleanContent}</em>`;
    } else if (locationMatch) {
        const url = locationMatch[1];
        element.innerHTML = `📍 <a href="${url}" target="_blank">Localização compartilhada</a>`;
    }
    else {
        // Para texto normal e links
        const escapedContent = element.textContent = cleanContent; // Previne XSS
        const urlRegex = /(https?:\/\/[^\s]+)/g;
        element.innerHTML = escapedContent.replace(/\n/g, '<br>').replace(urlRegex, '<a href="$1" target="_blank">$1</a>');
    }
}

function setupCustomAudioPlayers() {
    document.querySelectorAll('audio[controls]').forEach(audioEl => {
        if (audioEl.nextElementSibling && audioEl.nextElementSibling.classList.contains('custom-audio-player')) {
            return; // Player já foi inicializado
        }

        const playerContainer = document.createElement('div');
        playerContainer.className = 'custom-audio-player';

        const playPauseBtn = document.createElement('button');
        playPauseBtn.className = 'play-pause-btn';
        playPauseBtn.innerHTML = `
            <svg class="play-icon" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
            <svg class="pause-icon" style="display:none;" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
        `;

        const progressBarContainer = document.createElement('div');
        progressBarContainer.className = 'progress-bar-container';
        progressBarContainer.innerHTML = `
            <div class="progress-bar">
                <div class="progress-bar-played"></div>
                <div class="progress-bar-handle"></div>
            </div>
        `;
        
        const timeDisplay = document.createElement('span');
        timeDisplay.className = 'time-display';
        timeDisplay.textContent = '0:00';

        // Monta o player
        playerContainer.appendChild(playPauseBtn);
        playerContainer.appendChild(progressBarContainer);
        playerContainer.appendChild(timeDisplay);

        // Esconde o player original e insere o customizado
        audioEl.style.display = 'none';
        audioEl.after(playerContainer);

        // Referências aos elementos internos
        const playIcon = playPauseBtn.querySelector('.play-icon');
        const pauseIcon = playPauseBtn.querySelector('.pause-icon');
        const progressBar = progressBarContainer.querySelector('.progress-bar');
        const progressBarPlayed = progressBarContainer.querySelector('.progress-bar-played');
        const progressBarHandle = progressBarContainer.querySelector('.progress-bar-handle');

        const formatTime = (seconds) => {
            const minutes = Math.floor(seconds / 60);
            const secs = Math.floor(seconds % 60);
            return `${minutes}:${secs.toString().padStart(2, '0')}`;
        };

        audioEl.addEventListener('loadedmetadata', () => {
            timeDisplay.textContent = formatTime(audioEl.duration);
        });

        audioEl.addEventListener('timeupdate', () => {
            const progress = (audioEl.currentTime / audioEl.duration) * 100;
            progressBarPlayed.style.width = `${progress}%`;
            progressBarHandle.style.left = `${progress}%`;
            timeDisplay.textContent = formatTime(audioEl.currentTime);
        });

        audioEl.addEventListener('play', () => {
            playIcon.style.display = 'none';
            pauseIcon.style.display = 'block';
        });

        audioEl.addEventListener('pause', () => {
            playIcon.style.display = 'block';
            pauseIcon.style.display = 'none';
        });

        audioEl.addEventListener('ended', () => {
            timeDisplay.textContent = formatTime(audioEl.duration);
        });

        playPauseBtn.addEventListener('click', () => {
            if (audioEl.paused) {
                audioEl.play();
            } else {
                audioEl.pause();
            }
        });

        // Lógica para arrastar a barra de progresso
        let isDragging = false;

        const startDrag = (e) => {
            isDragging = true;
            updateSeek(e);
        };

        const stopDrag = () => {
            if (isDragging) {
                isDragging = false;
            }
        };

        const updateSeek = (e) => {
            if (!isDragging) return;
            const progressBarRect = progressBar.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            let newTime = (clientX - progressBarRect.left) / progressBarRect.width * audioEl.duration;
            newTime = Math.max(0, Math.min(newTime, audioEl.duration));
            audioEl.currentTime = newTime;
        };

        progressBar.addEventListener('mousedown', startDrag);
        document.addEventListener('mousemove', updateSeek);
        document.addEventListener('mouseup', stopDrag);

        progressBar.addEventListener('touchstart', startDrag);
        document.addEventListener('touchmove', updateSeek);
        document.addEventListener('touchend', stopDrag);
    });
}