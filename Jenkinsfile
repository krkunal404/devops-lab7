// CI/CD for the BMW M4 site:
// Checkout → Install → [Unit tests ‖ Lint ‖ Secret scan] → Build image → Deploy to staging
//   → Approval → Deploy to production
pipeline {
  agent any

  options {
    timestamps()
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '20'))
  }

  // Automated trigger: Jenkins checks GitHub every 2 minutes and builds new commits.
  triggers { pollSCM('H/2 * * * *') }

  parameters {
    booleanParam(name: 'REQUIRE_APPROVAL', defaultValue: true,
                 description: 'Stop before production and wait for a human to press "Ship it"')
    booleanParam(name: 'SIMULATE_BAD_RELEASE', defaultValue: false,
                 description: 'Deploy a release whose health check fails (watch the automatic rollback)')
  }

  environment {
    IMAGE   = 'bmw-m4-site'
    VERSION = "1.0.${env.BUILD_NUMBER}"
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
        sh 'git log -1 --oneline'
      }
    }

    stage('Install') {
      steps {
        dir('app') { sh 'node --version && npm ci --no-audit --no-fund' }
      }
    }

    stage('Quality gates') {
      parallel {
        stage('Unit tests') {
          steps { dir('app') { sh 'npm test' } }
          post { always { junit allowEmptyResults: true, testResults: 'app/test-results.xml' } }
        }
        stage('Lint') {
          steps { dir('app') { sh 'npm run lint' } }
        }
        stage('Secret scan') {
          steps { sh 'bash ci/secret-scan.sh' }
        }
      }
    }

    stage('Build image') {
      steps {
        sh 'docker build -t $IMAGE:$VERSION -t $IMAGE:latest app'
        sh 'docker image ls $IMAGE'
        writeFile file: 'build-info.json', text: """{
  "version": "${env.VERSION}",
  "image": "${env.IMAGE}:${env.VERSION}",
  "commit": "${env.GIT_COMMIT}",
  "build_url": "${env.BUILD_URL}"
}
"""
        archiveArtifacts artifacts: 'build-info.json'
      }
    }

    stage('Deploy to staging') {
      // ci/deploy.sh reads the SIMULATE_BAD_RELEASE parameter (Jenkins exports parameters as env vars)
      steps { sh 'bash ci/deploy.sh staging 8082' }
    }

    stage('Approval') {
      // params are empty on the very first build: treat that as "approval required".
      when { expression { params.REQUIRE_APPROVAL != false } }
      steps {
        timeout(time: 10, unit: 'MINUTES') {
          input message: "Staging runs ${env.VERSION} (http://localhost:8082). Ship it to production?",
                ok: 'Ship it'
        }
      }
    }

    stage('Deploy to production') {
      steps { sh 'bash ci/deploy.sh production 8090' }
    }
  }

  post {
    success { echo "✅ ${env.VERSION} is live in production → http://localhost:8090" }
    failure { echo "❌ The pipeline stopped. Open the first red stage to see why. Production was not changed." }
  }
}
