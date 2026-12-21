package studio.organon.server.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import studio.organon.server.domain.corpus.Epoch;
import studio.organon.server.error.ConflictException;
import studio.organon.server.error.NotFoundException;
import studio.organon.server.web.dto.PhilosopherRequest;
import studio.organon.server.web.dto.SemanticConceptRequest;
import studio.organon.server.web.dto.TermDefinitionDto;
import studio.organon.server.web.dto.TermDefinitionRequest;

/**
 * Corregir y borrar en el glosario contra el PostgreSQL real, que es quien
 * arrastra las definiciones de una palabra borrada. Todo se deshace al acabar.
 */
@Tag("integracion")
@Transactional
@SpringBootTest(properties = "organon.search.reindex-on-startup=false")
class SemanticsIntegrationTest {

    @Autowired private CorpusService corpus;
    @Autowired private SemanticsService semantics;
    @Autowired private EntityManager entityManager;

    private long autora;
    private long palabra;

    @BeforeEach
    void glosario() {
        autora = corpus.createPhilosopher(
                new PhilosopherRequest("Pensadora de prueba de glosario", Epoch.MODERNA, null, null, null)).id();
        palabra = semantics.createConcept(
                new SemanticConceptRequest("Palabra de prueva", "Una descripción")).id();
    }

    @Test
    @DisplayName("Corregir la palabra conserva sus definiciones")
    void corregirPalabra() {
        definir(palabra);
        olvidar();

        var corregida = semantics.updateConcept(
                palabra, new SemanticConceptRequest("Palabra de prueba", "Una descripción"));
        olvidar();

        assertThat(corregida.definitionCount()).isOne();
        var comparada = semantics.compareConcept(palabra);
        assertThat(comparada.term()).isEqualTo("Palabra de prueba");
        assertThat(comparada.readings()).extracting(TermDefinitionDto::philosopherId).containsExactly(autora);
    }

    @Test
    @DisplayName("Se pueden corregir solo las mayúsculas de una palabra")
    void corregirMayusculas() {
        semantics.updateConcept(palabra, new SemanticConceptRequest("PALABRA de prueva", null));
        olvidar();

        assertThat(semantics.compareConcept(palabra).term()).isEqualTo("PALABRA de prueva");
    }

    @Test
    @DisplayName("Una palabra no puede corregirse hasta coincidir con otra")
    void corregirHastaRepetir() {
        semantics.createConcept(new SemanticConceptRequest("Otra palabra de prueba", null));

        assertThatThrownBy(() -> semantics.updateConcept(
                palabra, new SemanticConceptRequest("OTRA palabra de prueba", null)))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    @DisplayName("Borrar la palabra borra también lo que cada autor entiende por ella")
    void borrarPalabra() {
        definir(palabra);
        olvidar();

        semantics.deleteConcept(palabra);
        olvidar();

        assertThatThrownBy(() -> semantics.compareConcept(palabra)).isInstanceOf(NotFoundException.class);
        assertThat(semantics.listDefinitions(null, autora)).isEmpty();
    }

    @Test
    @DisplayName("Borrar una definición deja la palabra en el glosario")
    void borrarDefinicion() {
        long definicion = definir(palabra);
        olvidar();

        semantics.deleteDefinition(definicion);
        olvidar();

        assertThat(semantics.compareConcept(palabra).readings()).isEmpty();
    }

    private long definir(long concepto) {
        return semantics.createDefinition(
                new TermDefinitionRequest(concepto, autora, null, "Lo que entiende por ella", null)).id();
    }

    /** Escribe lo pendiente y vacia la memoria de Hibernate: como en una peticion nueva. */
    private void olvidar() {
        entityManager.flush();
        entityManager.clear();
    }
}
