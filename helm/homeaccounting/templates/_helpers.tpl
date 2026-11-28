{{- define "ha.labels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}
{{- define "ha.image" -}}{{ .Values.image.repository }}:{{ .Values.image.tag }}{{- end }}
