
pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
    }

    stages {

        stage('Checkout') {
            steps {
                echo 'Checking out AquaWatch source code'
                checkout scm
            }
        }

        stage('Install Dependencies') {
            steps {
                echo 'Installing Python dependencies'
                bat 'python --version'
                bat 'python -m pip install -r requirements.txt'
            }
        }

        stage('Run Tests') {
            steps {
                echo 'Running AquaWatch automated tests'
                bat 'python -m pytest -v'
            }
        }
     stage('Trivy Security Scan') {
    steps {
        echo 'Scanning AquaWatch for security vulnerabilities'

        bat '''
        "C:\\Tools\\Trivy\\trivy.exe" --cache-dir "C:\\TrivyCache" fs ^
        --skip-dirs venv ^
        --skip-dirs .git ^
        --skip-db-update ^
        --db-repository ghcr.io/aquasecurity/trivy-db:2 ^
        --scanners vuln,misconfig,secret ^
        --exit-code 1 ^
        --severity HIGH,CRITICAL ^
        .
        '''
    }
}

        stage('Build Validation') {
            steps {
                echo 'Validating AquaWatch Python application'
                bat 'python -m compileall -q app.py tests'
            }
        }

    }

    post {
        success {
            echo 'AquaWatch CI Pipeline completed successfully!'
        }

        failure {
            echo 'AquaWatch CI Pipeline failed. Check the console output.'
        }
    }
}
