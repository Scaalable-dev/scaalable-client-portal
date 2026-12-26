pipeline {
    agent any

    triggers {
        // Requires a GitHub webhook pointing to:
        // http://<EC2-IP-or-DOMAIN>:<JENKINS_PORT>/github-webhook/
        githubPush()
    }

    parameters {
        string(
            name: 'DEPLOY_BRANCH',
            defaultValue: 'main',
            description: 'Branch allowed to deploy in Multibranch jobs (e.g. main or bug/ayus-1-add-jenkins-bugfix). Avoids editing Jenkinsfile.'
        )
        string(
            name: 'ROLLBACK_TAG',
            defaultValue: '',
            description: 'Optional: enter an existing image tag (e.g. 12-a1b2c3d) to roll back without rebuilding. Leave empty for normal deploy.'
        )
        booleanParam(
            name: 'SKIP_DEPLOY',
            defaultValue: false,
            description: 'If checked, only builds and verifies images without deploying, then deletes the built images. If unchecked, deploys and keeps image versions.'
        )
    }

    options {
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timeout(time: 20, unit: 'MINUTES')
        timestamps()
    }

    environment {
        COMPOSE_PROJECT_NAME = 'scaalable-client-portal'
        API_IMAGE_REPO       = 'scaalable-client-portal-api'
        FRONTEND_IMAGE_REPO  = 'scaalable-client-portal-frontend'
        KEEP_IMAGE_VERSIONS  = '5'

        // Existing central-mysql container connection settings on this EC2 server
        DB_HOST = '172.31.32.66'
        DB_PORT = '3306'
        DB_NAME = 'client_portal'

        // Host ports exposed on EC2 (8081 avoids conflicting with Jenkins on 8080)
        API_PORT      = '8081'
        FRONTEND_PORT = '3000'

        // Non-secret Cashfree settings
        CASHFREE_ENV          = 'production'
        CASHFREE_API_VERSION  = '2023-08-01'
        CASHFREE_COMPANY_NAME = 'Scaalable Portal'
        CASHFREE_CURRENCY     = 'INR'
    }

    stages {
        stage('Prepare & Verify') {
            when {
                // Works for both standard Pipeline jobs (BRANCH_NAME is null) and Multibranch jobs
                expression { !env.BRANCH_NAME || !params.DEPLOY_BRANCH || env.BRANCH_NAME == params.DEPLOY_BRANCH }
            }
            steps {
                sh '''
                    set -e
                    rm -f .deploy_target_tag .deploy_prev_tag .deploy_started .deploy_skip

                    echo "Branch: ${BRANCH_NAME:-$DEPLOY_BRANCH}"
                    echo "Commit: $(git rev-parse HEAD)"
                    docker --version
                    docker compose version

                    # Save currently running image tag so we can auto-roll back if this deploy fails
                    PREV_API_IMAGE=$(docker inspect --format='{{.Config.Image}}' client-portal-api 2>/dev/null || true)
                    PREV_TAG=""
                    case "$PREV_API_IMAGE" in
                        "${API_IMAGE_REPO}:"*)
                            PREV_TAG="${PREV_API_IMAGE#${API_IMAGE_REPO}:}"
                            ;;
                    esac
                    printf '%s' "$PREV_TAG" > .deploy_prev_tag
                    echo "Currently running tag: ${PREV_TAG:-<none>}"

                    if [ "${SKIP_DEPLOY:-false}" = "true" ] && [ -n "${ROLLBACK_TAG:-}" ]; then
                        echo "ERROR: Cannot set ROLLBACK_TAG when SKIP_DEPLOY is true."
                        exit 1
                    fi

                    if [ -n "${ROLLBACK_TAG:-}" ]; then
                        case "$ROLLBACK_TAG" in
                            *[!A-Za-z0-9._-]* )
                                echo "ERROR: Invalid ROLLBACK_TAG format: $ROLLBACK_TAG"
                                exit 1
                                ;;
                        esac
                        if ! docker image inspect "${API_IMAGE_REPO}:${ROLLBACK_TAG}" > /dev/null 2>&1 || \
                           ! docker image inspect "${FRONTEND_IMAGE_REPO}:${ROLLBACK_TAG}" > /dev/null 2>&1; then
                            echo "ERROR: Rollback tag '${ROLLBACK_TAG}' not found locally."
                            echo "Available API image tags:"
                            docker images "${API_IMAGE_REPO}" --format '  {{.Tag}}  ({{.CreatedAt}})'
                            echo "Available Frontend image tags:"
                            docker images "${FRONTEND_IMAGE_REPO}" --format '  {{.Tag}}  ({{.CreatedAt}})'
                            exit 1
                        fi
                        TARGET_TAG="$ROLLBACK_TAG"
                        echo "Mode: ROLLBACK to tag ${TARGET_TAG}"
                    elif [ "${SKIP_DEPLOY:-false}" = "true" ]; then
                        SHORT_SHA=$(git rev-parse --short HEAD)
                        TARGET_TAG="${BUILD_NUMBER}-${SHORT_SHA}"
                        touch .deploy_skip
                        echo "Mode: BUILD VERIFY ONLY (SKIP_DEPLOY=true) tag ${TARGET_TAG}"
                    else
                        SHORT_SHA=$(git rev-parse --short HEAD)
                        TARGET_TAG="${BUILD_NUMBER}-${SHORT_SHA}"
                        echo "Mode: BUILD & DEPLOY tag ${TARGET_TAG}"
                    fi

                    printf '%s' "$TARGET_TAG" > .deploy_target_tag
                '''
            }
        }

        stage('Build & Deploy') {
            when {
                expression { !env.BRANCH_NAME || !params.DEPLOY_BRANCH || env.BRANCH_NAME == params.DEPLOY_BRANCH }
            }
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: 'mysql-db-credentials',
                        usernameVariable: 'DB_USERNAME',
                        passwordVariable: 'DB_PASSWORD'
                    ),
                    string(credentialsId: 'portal-jwt-secret', variable: 'JWT_SECRET'),
                    string(credentialsId: 'portal-admin-email', variable: 'ADMIN_EMAIL'),
                    string(credentialsId: 'portal-admin-password', variable: 'ADMIN_PASSWORD'),
                    string(credentialsId: 'cashfree-app-id', variable: 'CASHFREE_APP_ID'),
                    string(credentialsId: 'cashfree-secret-key', variable: 'CASHFREE_SECRET_KEY')
                ]) {
                    sh '''
                        set -e
                        export IMAGE_TAG="$(cat .deploy_target_tag)"
                        docker compose config --quiet

                        if [ "${SKIP_DEPLOY:-false}" = "true" ]; then
                            echo "Building images for verification only (SKIP_DEPLOY=true): ${IMAGE_TAG}"
                            docker compose build --pull api frontend
                            echo "Build verified successfully. Skipping deploy."
                        elif [ -n "${ROLLBACK_TAG:-}" ]; then
                            echo "Rolling back to existing images tagged: ${IMAGE_TAG}"
                            touch .deploy_started
                            docker compose up -d --no-build --remove-orphans
                        else
                            echo "Building images with tag: ${IMAGE_TAG}"
                            docker compose build --pull api frontend
                            touch .deploy_started
                            docker compose up -d --no-build --remove-orphans
                        fi
                    '''
                }
            }
        }

        stage('Health Check') {
            when {
                allOf {
                    expression { !env.BRANCH_NAME || !params.DEPLOY_BRANCH || env.BRANCH_NAME == params.DEPLOY_BRANCH }
                    expression { !params.SKIP_DEPLOY }
                }
            }
            steps {
                sh '''
                    set -e
                    echo "Waiting for API on http://127.0.0.1:${API_PORT}/api/services ..."
                    API_OK=0
                    for i in $(seq 1 30); do
                        if curl -sf "http://127.0.0.1:${API_PORT}/api/services" > /dev/null; then
                            API_OK=1
                            echo "API is healthy (attempt $i)."
                            break
                        fi
                        sleep 2
                    done
                    if [ "$API_OK" -ne 1 ]; then
                        echo "ERROR: API did not become healthy in time."
                        exit 1
                    fi

                    echo "Checking frontend on http://127.0.0.1:${FRONTEND_PORT}/ ..."
                    curl -sf "http://127.0.0.1:${FRONTEND_PORT}/" > /dev/null
                    echo "Checking Nginx /api proxy on http://127.0.0.1:${FRONTEND_PORT}/api/services ..."
                    curl -sf "http://127.0.0.1:${FRONTEND_PORT}/api/services" > /dev/null
                    echo "All services are healthy."
                '''
            }
        }
    }

    post {
        success {
            sh '''
                set -e
                ACTIVE_TAG="$(cat .deploy_target_tag 2>/dev/null || true)"
                PREV_TAG="$(cat .deploy_prev_tag 2>/dev/null || true)"

                if [ -f .deploy_skip ] || [ "${SKIP_DEPLOY:-false}" = "true" ]; then
                    echo "=== Build verified! Deploy skipped (SKIP_DEPLOY=true). ==="
                    if [ -n "$ACTIVE_TAG" ] && [ "$ACTIVE_TAG" != "$PREV_TAG" ]; then
                        echo "Removing temporary build-check images for tag: ${ACTIVE_TAG}"
                        docker rmi "${API_IMAGE_REPO}:${ACTIVE_TAG}" "${FRONTEND_IMAGE_REPO}:${ACTIVE_TAG}" || true
                    fi
                    docker image prune -f || true
                    echo "Live containers remain unchanged (tag: ${PREV_TAG:-<none>})."
                else
                    echo "Deployed tag: ${ACTIVE_TAG}"
                    docker compose ps

                    # Keep the newest KEEP_IMAGE_VERSIONS version tags per repo (and always keep the active tag)
                    for REPO in "$API_IMAGE_REPO" "$FRONTEND_IMAGE_REPO"; do
                        TAGS_TO_DELETE=$(docker images "$REPO" --format '{{.CreatedAt}}|{{.Tag}}' \
                            | sort -r \
                            | cut -d'|' -f2 \
                            | grep -v -E '^(<none>|latest)$' \
                            | awk -v keep="$KEEP_IMAGE_VERSIONS" -v active="$ACTIVE_TAG" '
                                !seen[$0]++ {
                                    count++
                                    if (count > keep && $0 != active) print $0
                                }' || true)
                        for OLD_TAG in $TAGS_TO_DELETE; do
                            echo "Removing old image: ${REPO}:${OLD_TAG}"
                            docker rmi "${REPO}:${OLD_TAG}" || true
                        done
                    done

                    docker image prune -f || true
                    echo "Available rollback tags:"
                    docker images "$API_IMAGE_REPO" --format '  {{.Tag}}  ({{.CreatedAt}})'
                    echo "Deployment succeeded! Frontend: 127.0.0.1:${FRONTEND_PORT}, API: 127.0.0.1:${API_PORT}"
                fi

                rm -f .deploy_target_tag .deploy_prev_tag .deploy_started .deploy_skip
            '''
        }
        failure {
            withCredentials([
                usernamePassword(
                    credentialsId: 'mysql-db-credentials',
                    usernameVariable: 'DB_USERNAME',
                    passwordVariable: 'DB_PASSWORD'
                ),
                string(credentialsId: 'portal-jwt-secret', variable: 'JWT_SECRET'),
                string(credentialsId: 'portal-admin-email', variable: 'ADMIN_EMAIL'),
                string(credentialsId: 'portal-admin-password', variable: 'ADMIN_PASSWORD'),
                string(credentialsId: 'cashfree-app-id', variable: 'CASHFREE_APP_ID'),
                string(credentialsId: 'cashfree-secret-key', variable: 'CASHFREE_SECRET_KEY')
            ]) {
                sh '''
                    PREV_TAG="$(cat .deploy_prev_tag 2>/dev/null || true)"
                    TARGET_TAG="$(cat .deploy_target_tag 2>/dev/null || true)"

                    if [ -f .deploy_skip ] || [ "${SKIP_DEPLOY:-false}" = "true" ]; then
                        echo "=== Build verification failed (SKIP_DEPLOY=true). Live containers were not touched. ==="
                        if [ -n "$TARGET_TAG" ] && [ "$TARGET_TAG" != "$PREV_TAG" ]; then
                            docker rmi "${API_IMAGE_REPO}:${TARGET_TAG}" "${FRONTEND_IMAGE_REPO}:${TARGET_TAG}" 2>/dev/null || true
                        fi
                        docker image prune -f || true
                    else
                        echo "=== Status & logs of failed deploy ==="
                        docker compose ps || true
                        docker compose logs --tail=100 api frontend || true

                        if [ -f .deploy_started ] && [ -n "$PREV_TAG" ] && [ "$PREV_TAG" != "$TARGET_TAG" ]; then
                            if docker image inspect "${API_IMAGE_REPO}:${PREV_TAG}" > /dev/null 2>&1 && \
                               docker image inspect "${FRONTEND_IMAGE_REPO}:${PREV_TAG}" > /dev/null 2>&1; then
                                echo "=== Auto-rolling back to previous healthy tag: ${PREV_TAG} ==="
                                export IMAGE_TAG="$PREV_TAG"
                                docker compose up -d --no-build --remove-orphans || true
                                docker compose ps || true
                            else
                                echo "Previous tag '${PREV_TAG}' images not found locally; skipping auto-rollback."
                            fi
                        else
                            echo "No previous deploy to auto-roll back to."
                        fi
                    fi

                    rm -f .deploy_target_tag .deploy_prev_tag .deploy_started .deploy_skip
                '''
            }
            echo "Build/Deployment failed. Check the logs above."
        }
    }
}
