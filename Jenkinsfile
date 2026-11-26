// Pipeline do MCP TDD ERP4g (AD-002).
// Toda branch roda os testes. A master também gera a imagem, publica no SRV15VM e roda o smoke pela rede.
pipeline {
    agent any

    options {
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '20'))
    }

    environment {
        IMAGEM = 'mcp-tdd-erp4g:candidata'
        MCP_URL = 'http://192.168.254.230:3100/mcp'
    }

    stages {
        stage('Testes') {
            agent {
                docker {
                    image 'node:24.11.1-bookworm-slim'
                    reuseNode true
                }
            }
            steps {
                sh 'npm ci'
                sh 'npm run lint'
                sh 'npm run format:check'
                sh 'npm run typecheck'
                sh 'npm test'
            }
        }

        stage('Imagem') {
            when { branch 'master' }
            steps {
                sh 'docker build --label org.opencontainers.image.revision=$GIT_COMMIT -t $IMAGEM .'
            }
        }

        stage('Deploy') {
            when { branch 'master' }
            steps {
                sh 'sh scripts/deploy-interno.sh $IMAGEM'
            }
        }

        stage('Smoke') {
            when {
                branch 'master'
                beforeAgent true
            }
            agent {
                docker {
                    image 'node:24.11.1-bookworm-slim'
                    reuseNode true
                }
            }
            steps {
                sh 'node scripts/smoke.mjs $MCP_URL live'
            }
        }
    }
}
