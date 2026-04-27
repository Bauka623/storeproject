variable "region" {
  description = "Cloud region / zone for the VM"
  type        = string
  default     = "ru-central1-a"
}

variable "instance_type" {
  description = "VM platform / instance type"
  type        = string
  default     = "standard-v3"
}

variable "ssh_public_key_path" {
  description = "Path to the SSH public key file"
  type        = string
  default     = "~/.ssh/id_rsa.pub"
}

variable "ubuntu_image_id" {
  description = "Boot disk image ID (Ubuntu 22.04 LTS)"
  type        = string
  # Yandex Cloud Ubuntu 22.04 image — update as needed
  default     = "fd8kdq6d0p8sij7h5qe3"
}

variable "disk_size_gb" {
  description = "Boot disk size in GB"
  type        = number
  default     = 40
}

variable "cores" {
  description = "Number of vCPU cores"
  type        = number
  default     = 2
}

variable "memory_gb" {
  description = "RAM in GB"
  type        = number
  default     = 4
}

variable "cloud_id" {
  description = "Yandex Cloud ID"
  type        = string
}

variable "folder_id" {
  description = "Yandex Cloud folder ID"
  type        = string
}
